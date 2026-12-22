import Alert from "../models/Alert.js";
import User from "../models/User.js";
import baseEmailTemplate from "../mail/templates/baseEmailTemplate.js";
import mailSender from "../utils/mailSender.js";
import { getQuotes } from "./marketData.service.js";

const DEFAULT_INTERVAL_MS = 5 * 60 * 1000;
// TwelveData's free tier allows 8 requests a minute, so check a few symbols per run
const DEFAULT_SYMBOLS_PER_RUN = 8;

const escapeHtml = (text) =>
    String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const sendAlertEmail = async (alert, price) => {
    const user = await User.findById(alert.userId).select("email firstName");
    if (!user?.email) return;

    const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:3001").replace(/\/$/, "");
    const direction = alert.condition === "above" ? "risen above" : "fallen below";
    const currency = alert.currency ? ` ${escapeHtml(alert.currency)}` : "";

    const isAbove = alert.condition === "above";
    const arrowColor = isAbove ? "#22c55e" : "#ef4444";
    const arrow = isAbove ? "&#9650;" : "&#9660;";

    const html = baseEmailTemplate({
        title: `${alert.symbol} price alert`,
        eyebrow: "Price Alert",
        heading: `${escapeHtml(alert.symbol)} has ${direction} your target`,
        body: `
            <p style="margin:0 0 20px;color:#d4d4d8;">Hi ${escapeHtml(user.firstName || "there")},</p>
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#1a1a1a;border:1px solid #2a2a2a;border-radius:12px;overflow:hidden;margin:0 0 20px;">
              <tr>
                <td style="padding:20px;" align="center">
                  <p style="margin:0 0 4px;color:#71717a;font-size:12px;text-transform:uppercase;letter-spacing:1px;">Current Price</p>
                  <p style="margin:0;color:${arrowColor};font-size:32px;font-weight:700;">${arrow} ${price}${currency}</p>
                </td>
                <td style="padding:20px;border-left:1px solid #2a2a2a;" align="center">
                  <p style="margin:0 0 4px;color:#71717a;font-size:12px;text-transform:uppercase;letter-spacing:1px;">Your Target</p>
                  <p style="margin:0;color:#ffffff;font-size:32px;font-weight:700;">${alert.targetPrice}${currency}</p>
                </td>
              </tr>
            </table>
            ${alert.note ? `<table width="100%" cellpadding="0" cellspacing="0" style="background:#1a1a1a;border:1px solid #2a2a2a;border-radius:10px;margin:0 0 20px;"><tr><td style="padding:14px 18px;"><p style="margin:0 0 2px;color:#71717a;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;">Your Note</p><p style="margin:0;color:#d4d4d8;font-size:14px;">${escapeHtml(alert.note)}</p></td></tr></table>` : ""}
            <p style="margin:0;font-size:12px;color:#52525b;">Prices may be delayed. This alert has been switched off automatically.</p>
        `,
        ctaText: "View on Dashboard",
        ctaUrl: `${frontendUrl}/dashboard`,
        footerNote: "You received this because you set a price alert on Zelbi.",
    });

    await mailSender(user.email, `Zelbi alert: ${alert.symbol} ${alert.condition} ${alert.targetPrice}`, html, {
        type: "price_alert",
        userId: user._id,
    });
};

/**
 * Checks one batch of active alerts against the latest prices and emails
 * users whose alerts fire. Symbols checked least recently go first.
 */
export const checkAlerts = async ({ symbolsPerRun = DEFAULT_SYMBOLS_PER_RUN } = {}) => {
    const symbols = await Alert.aggregate([
        { $match: { status: "active" } },
        { $group: { _id: "$symbol", lastCheckedAt: { $min: "$lastCheckedAt" } } },
        { $sort: { lastCheckedAt: 1 } },
        { $limit: symbolsPerRun },
    ]);
    if (symbols.length === 0) return { checked: 0, triggered: 0 };

    const symbolNames = symbols.map((s) => s._id);
    const quotes = await getQuotes(symbolNames);
    await Alert.updateMany(
        { symbol: { $in: symbolNames }, status: "active" },
        { lastCheckedAt: new Date() }
    );

    let triggered = 0;
    for (const symbol of symbolNames) {
        const price = quotes[symbol]?.price;
        if (price === null || price === undefined) continue;

        const due = await Alert.find({
            symbol,
            status: "active",
            $or: [
                { condition: "above", targetPrice: { $lte: price } },
                { condition: "below", targetPrice: { $gte: price } },
            ],
        });

        for (const alert of due) {
            // Claim the alert atomically so it only fires once, even with several server instances
            const claimed = await Alert.findOneAndUpdate(
                { _id: alert._id, status: "active" },
                { status: "triggered", triggeredAt: new Date(), triggeredPrice: price },
                { new: true }
            );
            if (!claimed) continue;

            triggered++;
            try {
                await sendAlertEmail(claimed, price);
            } catch (err) {
                console.error(`Failed to send alert email for ${symbol}:`, err.message);
            }
        }
    }

    return { checked: symbolNames.length, triggered };
};

let timer = null;

export const startAlertChecker = () => {
    if (timer) return;
    if (!process.env.TWELVEDATA_API_KEY) {
        console.warn("Price alerts are disabled: TWELVEDATA_API_KEY is not set");
        return;
    }

    const interval = Number(process.env.ALERT_CHECK_INTERVAL_MS) || DEFAULT_INTERVAL_MS;
    const symbolsPerRun = Number(process.env.ALERT_SYMBOLS_PER_RUN) || DEFAULT_SYMBOLS_PER_RUN;
    let running = false;

    timer = setInterval(async () => {
        if (running) return;
        running = true;
        try {
            const { checked, triggered } = await checkAlerts({ symbolsPerRun });
            if (triggered > 0) console.log(`Price alerts: checked ${checked} symbols, triggered ${triggered}`);
        } catch (err) {
            console.error("Price alert check failed:", err.message);
        } finally {
            running = false;
        }
    }, interval);
    timer.unref();

    console.log(`Price alert checker running every ${Math.round(interval / 1000)}s`);
};
