/** @type {import('next').NextConfig} */
// Exported as static files and served by the API service from the same origin (see ../Dockerfile).
// Security headers are set by the API (app/main.py).
export default { output: "export", trailingSlash: true, poweredByHeader: false, images: { unoptimized: true } };
