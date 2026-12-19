// Bọc async middleware/controller: forward lỗi vào next() cho global errorHandler.
// Handler chỉ throw AppError(status); map status + format 500 nằm ở errorMiddleware.
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
