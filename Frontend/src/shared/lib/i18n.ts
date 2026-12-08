// Copy dùng chung và locale của ứng dụng. Các chuỗi riêng từng feature có thể
// được tách thêm theo từng namespace khi app hỗ trợ nhiều ngôn ngữ.
export const APP_LOCALE = "vi-VN";

export const messages = {
    common: {
        sent: "Đã gửi",
        seen: "Đã xem",
        yesterday: "Hôm qua",
        loading: "Đang tải...",
    },
} as const;
