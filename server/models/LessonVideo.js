import mongoose from 'mongoose';

const lessonVideoSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, default: '', trim: true, maxlength: 3000 },
    videoUrl: { type: String, required: true, trim: true },
    videoId: { type: String, required: true, match: /^[A-Za-z0-9_-]{11}$/ },
    lessonId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lesson', required: true, index: true },
    category: { type: String, default: 'programming', trim: true, maxlength: 80 },
    displayOrder: { type: Number, required: true, min: 1, default: 1 },
    published: { type: Boolean, default: false },
  },
  { timestamps: true }
);

lessonVideoSchema.index({ lessonId: 1, displayOrder: 1 });

export default mongoose.model('LessonVideo', lessonVideoSchema);
