import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';

export const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 1 * 1024 * 1024, // 1MB
    }
});

const uploadOnce = (buffer, options = {}) => new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream({
        folder: "joychat/avatars",
        resource_type: "image",
        transformation: [{ width: 200, height: 200, crop: "fill" }],
        timeout: 120000,
        ...options
    }, (error, result) => {
        if (error) {
            reject(error);
        } else {
            resolve(result);
        }
    });

    uploadStream.end(buffer);
});

export const uploadImageFromBuffer = async (buffer, options = {}) => {
    const maxAttempts = 2;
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

            console.warn(`Cloudinary upload timeout (attempt ${attempt}), retrying...`);
        }
    }

    throw lastError;
};