/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: false,
    output: "standalone",
    turbopack: {
        root: process.cwd(),
    },
};

export default nextConfig;
