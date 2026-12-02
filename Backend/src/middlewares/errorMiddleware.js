import { logger } from "../libs/logger.js";

export const notFoundHandler = (_req, res) => {
    return res.status(404).json({ message: "API không tồn tại" });
};

export const errorHandler = (error, _req, res, next) => {
    // Log đầy đủ ở server để debug, nhưng không trả chi tiết nội bộ cho client.
    // Lỗi nghiệp vụ (AppError 4xx) không cần log như "UnhandledError".
    const isExpectedAppError = error?.name === "AppError" && (error.status || 500) < 500;
    if (!isExpectedAppError) {
        logger.error("UnhandledError", {
            requestId: _req.id,
            name: error?.name,
            message: error?.message,
            code: error?.code,
            stack: error?.stack,
        });
    }

    if (res.headersSent) {
        // Đã gửi response/stream: không thể sửa status, chuyển cho Express kết
        // nối dở dang thay vì nuốt lỗi làm socket treo.
        return next(error);
    }

    if (error?.name === "ValidationError") {
        return res.status(400).json({
            message: "Dữ liệu không hợp lệ",
            details: Object.values(error.errors || {}).map((item) => item.message),
        });
    }

    if (error?.code === 11000) {
        return res.status(409).json({ message: "Dữ liệu đã tồn tại" });
    }

    if (error?.name === "CastError" || error?.name === "BSONError") {
        return res.status(400).json({ message: "ID không hợp lệ" });
    }

    if (error?.name === "MulterError") {
        return res.status(400).json({ message: "Upload file thất bại" });
    }

    if (error?.name === "AppError") {
        return res.status(error.status || 500).json({
            message: error.message,
            ...(error.code ? { code: error.code } : {}),
            ...(error.details ? { details: error.details } : {}),
        });
    }

    return res.status(500).json({ message: "Đã xảy ra lỗi hệ thống" });
};
