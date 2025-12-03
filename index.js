// index.js — Express upload server for Futuremation
const express = require('express');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const streamifier = require('streamifier');
const cors = require('cors');

if (!process.env.CLOUDINARY_URL) {
  console.error('ERROR: CLOUDINARY_URL environment variable is not set.');
  console.error('Set it to: cloudinary://API_KEY:API_SECRET@CLOUD_NAME');
  process.exit(1);
}

cloudinary.config(); // reads CLOUDINARY_URL

const app = express();
app.use(cors()); // allow cross-origin requests from your GitHub Pages site
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024 } }); // 12 MB per file

// quick health check
app.get('/', (req, res) => res.send('FM Upload Server is running'));

// HEAD for client detection
app.head('/api/upload', (req,res) => res.sendStatus(200));

// POST /api/upload - field name 'files' (multiple)
app.post('/api/upload', upload.array('files', 10), async (req, res) => {
  try {
    const files = req.files || [];
    if (!files.length) {
      return res.json({ success: true, imageUrls: [] });
    }

    // upload each file to Cloudinary using streams
    const uploadOne = file => new Promise((resolve, reject) => {
      const cld = cloudinary.uploader.upload_stream({ folder: 'futuremation-requests' }, (err, result) => {
        if (err) return reject(err);
        resolve(result.secure_url);
      });
      streamifier.createReadStream(file.buffer).pipe(cld);
    });

    const promises = files.map(f => uploadOne(f));
    const urls = await Promise.all(promises);

    return res.json({ success: true, imageUrls: urls });
  } catch (err) {
    console.error('Upload error:', err);
    return res.status(500).json({ success: false, error: err.message || 'upload failed' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`FM Upload Server listening on port ${PORT}`));
