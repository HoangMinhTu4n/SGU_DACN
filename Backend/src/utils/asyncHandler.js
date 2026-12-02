// Bọc async middleware/controller: forward lỗi vào next() cho global errorHandler,
// không cần try/catch trùng ở từng handler. (Controllers hiện tại vẫn tự map
// status code; dùng dần khi tách service layer.)
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
