import mongoose from 'mongoose';

const upgradeRequestSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    submittedCodeHash: { type: String, required: true, select: false },
    officialCodeHash: { type: String, default: '', select: false },
    status: { type: String, enum: ['pending', 'mismatch', 'approved'], default: 'pending', index: true },
    officialCodeEnteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

upgradeRequestSchema.index({ userId: 1, courseId: 1 }, { unique: true });

export default mongoose.model('UpgradeRequest', upgradeRequestSchema);
