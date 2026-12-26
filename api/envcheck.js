export default function handler(req, res) {
  const names = [
    "MONGODB_URL",
    "JWT_SECRET",
    "FRONTEND_URL",
    "NODE_ENV",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
    "RESEND_API_KEY",
  ];
  const out = {};
  for (const n of names) {
    const v = process.env[n];
    out[n] = v === undefined ? "UNSET" : v === "" ? "EMPTY" : `set(len=${v.length})`;
  }
  res.status(200).json(out);
}
