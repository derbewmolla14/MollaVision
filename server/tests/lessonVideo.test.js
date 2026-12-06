import test from 'node:test';
import assert from 'node:assert/strict';
import { validateVideoPayload } from '../controllers/lessonVideoController.js';

test('lesson videos accept canonical YouTube and Shorts URLs with a valid lesson', () => {
  const result = validateVideoPayload({
    title: 'Python basics',
    description: 'Introduction',
    videoUrl: 'https://youtube.com/shorts/abcdefghijk',
    lessonId: '0123456789abcdef01234567',
    displayOrder: '2',
    published: true,
  });

  assert.equal(result.error, undefined);
  assert.equal(result.updates.videoId, 'abcdefghijk');
  assert.equal(result.updates.videoUrl, 'https://www.youtube.com/watch?v=abcdefghijk');
  assert.equal(result.updates.displayOrder, 2);
});

test('lesson videos reject unsafe URLs, missing lessons, and invalid ordering', () => {
  const base = {
    title: 'Unsafe video',
    videoUrl: 'https://youtube.com.evil.example/watch?v=abcdefghijk',
    lessonId: '0123456789abcdef01234567',
    displayOrder: 1,
  };
  assert.match(validateVideoPayload(base).error, /valid YouTube/i);
  assert.match(validateVideoPayload({ ...base, videoUrl: 'https://youtu.be/abcdefghijk', lessonId: '' }).error, /valid lesson/i);
  assert.match(validateVideoPayload({ ...base, videoUrl: 'https://youtu.be/abcdefghijk', displayOrder: 0 }).error, /positive integer/i);
});
