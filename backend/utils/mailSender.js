import axios from "axios";
import dotenv from "dotenv";
import EmailLog from "../models/EmailLog.js";
import User from "../models/User.js";

dotenv.config();

// Records the send for the admin email log. Logging must never break sending.
const logEmail = async (email, title, meta, result) => {
    try {
        let userId = meta.userId;
        if (!userId) {
            const user = await User.findOne({ email }).select("_id").lean();
            userId = user?._id;
        }
        await EmailLog.create({
            to: email,
            userId,
            type: meta.type || "other",
            subject: title,
            ...result,
        });
    } catch (logError) {
        console.error("Failed to write email log:", logError.message);
    }
};

const mailSender = async (email, title, body, meta = {}) => {
    try {
        const response = await axios.post(
            "https://api.resend.com/emails",
            {
                from: `Zelbi <${process.env.MAIL_FROM || "onboarding@resend.dev"}>`,
                to: [email],
                subject: title,
                html: body,
            },
            {
                headers: {
                    Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
                    "Content-Type": "application/json",
                },
            }
        );

        console.log("Email sent:", response.data);
        await logEmail(email, title, meta, { status: "sent", messageId: response.data?.id });
        return response.data;
    } catch (error) {
        const reason = error.response?.data?.message || error.message;
        console.error("Email Error:", error.response?.data || error.message);
        await logEmail(email, title, meta, { status: "failed", error: String(reason).slice(0, 500) });
        throw error;
    }
};

export default mailSender;
