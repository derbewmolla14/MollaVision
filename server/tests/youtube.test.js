import test from 'node:test';
import assert from 'node:assert/strict';
import { getYouTubeEmbedUrl, getYouTubeVideoId } from '../utils/youtube.js';

test('YouTube watch, short, embed, and Shorts URLs produce safe video ids', () => {
  for (const url of [
    'https://www.youtube.com/watch?v=abcdefghijk',
    'https://youtu.be/abcdefghijk',
    'https://www.youtube.com/embed/abcdefghijk',
    'https://youtube.com/shorts/abcdefghijk',
  ]) {
    assert.equal(getYouTubeVideoId(url), 'abcdefghijk');
  }
  assert.equal(getYouTubeEmbedUrl('abcdefghijk'), 'https://www.youtube.com/embed/abcdefghijk');
});

test('invalid and lookalike YouTube hosts are rejected', () => {
  assert.equal(getYouTubeVideoId('https://youtube.com.evil.example/watch?v=abcdefghijk'), null);
  assert.equal(getYouTubeVideoId('https://youtu.be/not-a-valid-id'), null);
  assert.equal(getYouTubeVideoId('javascript:alert(1)'), null);
});
