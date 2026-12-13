import mongoose from 'mongoose';

const certificateRevocationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    certificateKey: { type: String, required: true, trim: true },
    revoked: { type: Boolean, default: true },
    reason: { type: String, default: '', trim: true, maxlength: 500 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

certificateRevocationSchema.index({ userId: 1, certificateKey: 1 }, { unique: true });

export default mongoose.model('CertificateRevocation', certificateRevocationSchema);
