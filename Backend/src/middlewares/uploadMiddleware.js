import { logger } from '../libs/logger.js';
import multer from "multer";
import { cloudinary } from "../libs/runtime.js";

const MAX_MESSAGE_FILE_SIZE = 25 * 1024 * 1024;
const allowedMessageMimeTypes = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "video/mp4",
    "video/webm",
    "video/quicktime",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const allowedAvatarMimeTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 1 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        if (allowedAvatarMimeTypes.has(file.mimetype)) {
            cb(null, true);
            return;
        }

        cb(new multer.MulterError("LIMIT_UNEXPECTED_FILE", "file"));
    },
});

const uploadMessage = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_MESSAGE_FILE_SIZE },
    fileFilter: (_req, file, cb) => {
        if (allowedMessageMimeTypes.has(file.mimetype)) {
            cb(null, true);
            return;
        }

        cb(new multer.MulterError("LIMIT_UNEXPECTED_FILE", `file-${file.mimetype}`));
    },
});

export const uploadMessageFile = (req, res, next) => {
    uploadMessage.single("file")(req, res, (error) => {
        if (!error) {
            next();
            return;
        }

        if (error instanceof multer.MulterError) {
            if (error.code === "LIMIT_FILE_SIZE") {
                return res.status(400).json({ message: "File vượt quá 25MB" });
            }

            if (error.code === "LIMIT_UNEXPECTED_FILE") {
                return res.status(400).json({
                    message: "Định dạng file không được hỗ trợ. Chỉ hỗ trợ ảnh, video, PDF, DOC, DOCX",
                });
            }
        }

        return res.status(400).json({ message: "Upload file thất bại" });
    });
};

const uploadOnce = (buffer, options) => new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(options, (error, result) => {
        if (error) {
            reject(error);
        } else {
            resolve(result);
        }
    });

    uploadStream.end(buffer);
});

const uploadWithRetry = async (buffer, options, maxAttempts = 2) => {
    let lastError;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
            return await uploadOnce(buffer, options);
        } catch (error) {
            lastError = error;
            const isTimeout = error?.name === "TimeoutError" || error?.http_code === 499;

            if (!isTimeout || attempt === maxAttempts) {
                break;
            }

            logger.warn(`Cloudinary upload timeout (attempt ${attempt}), retrying...`);
        }
    }

    throw lastError;
};

export const uploadImageFromBuffer = (buffer, options = {}) => uploadWithRetry(buffer, {
    folder: "joychat/avatars",
    resource_type: "image",
    transformation: [{ width: 200, height: 200, crop: "fill" }],
    timeout: 120000,
    ...options,
});

export const uploadMessageFileFromBuffer = (buffer, options = {}) => uploadWithRetry(buffer, {
    folder: "joychat/messages",
    resource_type: "auto",
    transformation: undefined,
    timeout: 120000,
    ...options,
});

// Dọn file khi thay avatar / khi insert message thất bại. Không làm fail request chính.
export const deleteCloudinaryFile = async (publicId, resourceType = "image") => {
    if (!publicId) {
        return;
    }

    try {
        await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
    } catch (error) {
        logger.warn("Không thể xóa file Cloudinary:", publicId, error?.message);
    }
};
