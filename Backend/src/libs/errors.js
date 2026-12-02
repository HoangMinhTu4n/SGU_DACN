// Lỗi nghiệp vụ có status HTTP + mã ổn định để client phân biệt.
// Throw từ controller/service, asyncHandler forward, errorHandler map status.
export class AppError extends Error {
    constructor(message, status = 500, code = undefined, details = undefined) {
        super(message);
        this.name = "AppError";
        this.status = status;
        this.code = code;
        this.details = details;
    }

    static badRequest(message, code, details) { return new AppError(message, 400, code, details); }
    static unauthorized(message = "Không tìm thấy access token", code) { return new AppError(message, 401, code); }
    static forbidden(message = "Không có quyền", code) { return new AppError(message, 403, code); }
    static notFound(message = "Không tìm thấy", code) { return new AppError(message, 404, code); }
    static conflict(message = "Dữ liệu đã tồn tại", code) { return new AppError(message, 409, code); }
}
