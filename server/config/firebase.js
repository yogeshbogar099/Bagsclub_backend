const admin = require('firebase-admin');
const dotenv = require('dotenv');

dotenv.config();

// Check if credentials are provided in env
if (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
    try {
        const serviceAccount = JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON);
        admin.initializeApp({
            credential: admin.credential.cert(serviceAccount)
        });
        console.log('Firebase Admin Initialized with Credentials');
    } catch (error) {
        console.error('Failed to parse GOOGLE_APPLICATION_CREDENTIALS_JSON', error);
    }
} else {
    // Try default initialization (works if GOOGLE_APPLICATION_CREDENTIALS path is set or in GCP environment)
    try {
        admin.initializeApp();
        console.log('Firebase Admin Initialized (Default)');
    } catch (error) {
        console.warn('Firebase Admin not initialized. Firebase Auth verification will fail.');
    }
}

module.exports = admin;
