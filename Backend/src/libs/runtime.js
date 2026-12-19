// Dependency injection cho các dependency ngoài controller: Socket.IO và Cloudinary.
// Controller/service chỉ import runtime, không import trực tiếp socket/index hay cloudinary.
// Giá trị được set lúc khởi tạo (socket/index.js, app.js) và truy cập muộn qua proxy.

let ioInstance = null;
let cloudinaryInstance = null;

export const setIo = (value) => { ioInstance = value; };
export const setCloudinary = (value) => { cloudinaryInstance = value; };

export const getIo = () => {
    if (!ioInstance) {
        throw new Error("Socket.IO chưa được khởi tạo");
    }
    return ioInstance;
};

export const getCloudinary = () => {
    if (!cloudinaryInstance) {
        throw new Error("Cloudinary chưa được khởi tạo");
    }
    return cloudinaryInstance;
};

const lazyProxy = (getter) => new Proxy({}, {
    get(_target, prop) {
        if (typeof prop === "symbol") return undefined;
        const instance = getter();
        const value = instance[prop];
        return typeof value === "function" ? value.bind(instance) : value;
    },
});

// Giữ nguyên cú pháp `io.to(...).emit(...)` ở controller nhưng đã là DI.
export const io = lazyProxy(getIo);
export const cloudinary = lazyProxy(getCloudinary);
