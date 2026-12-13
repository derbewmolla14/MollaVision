import mongoose from 'mongoose';

const studyTimeSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    lessonId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lesson', required: true },
    seconds: { type: Number, min: 0, default: 0 },
    lastHeartbeatAt: { type: Date, default: null },
  },
  { timestamps: true }
);

studyTimeSchema.index({ userId: 1, lessonId: 1 }, { unique: true });

export default mongoose.model('StudyTime', studyTimeSchema);
