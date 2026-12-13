import test from 'node:test';
import assert from 'node:assert/strict';
import Enrollment from '../models/Enrollment.js';
import UpgradeRequest from '../models/UpgradeRequest.js';
import User from '../models/User.js';
import Course from '../models/Course.js';
import { verifyUpgradeRequest } from '../controllers/upgradeController.js';
import { hashReferenceCode } from '../utils/upgradeCode.js';

test('upgrade verification grants only the requested course after a reference match', async (context) => {
  const originalMethods = {
    findById: UpgradeRequest.findById,
    findOneAndUpdate: Enrollment.findOneAndUpdate,
    updateOne: User.updateOne,
    courseFindById: Course.findById,
  };
  const enrollmentWrites = [];
  const userWrites = [];
  const upgradeRequest = {
    _id: 'request-1',
    userId: 'student-1',
    courseId: 'html-course',
    submittedCodeHash: hashReferenceCode('Paid Code 123'),
    officialCodeHash: '',
    status: 'pending',
    verifiedBy: null,
    verifiedAt: null,
    async save() {},
    async populate() { return this; },
  };

  UpgradeRequest.findById = () => ({ select: async () => upgradeRequest });
  Enrollment.findOneAndUpdate = async (filter, update) => {
    enrollmentWrites.push({ filter, update });
    return {};
  };
  User.updateOne = async (filter, update) => {
    userWrites.push({ filter, update });
    return {};
  };
  Course.findById = () => ({
    select: async () => ({ _id: 'html-course', isPremium: true }),
  });
  context.after(() => {
    Object.assign(UpgradeRequest, { findById: originalMethods.findById });
    Object.assign(Enrollment, { findOneAndUpdate: originalMethods.findOneAndUpdate });
    Object.assign(User, { updateOne: originalMethods.updateOne });
    Course.findById = originalMethods.courseFindById;
  });

  const verify = async (officialCode) => {
    const response = {
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        this.body = body;
        return this;
      },
    };
    await verifyUpgradeRequest({
      params: { requestId: upgradeRequest._id },
      body: { officialCode },
      user: { _id: 'admin-1' },
    }, response, (error) => { throw error; });
    return response;
  };

  const mismatch = await verify('Different Reference');
  assert.equal(mismatch.body.request.status, 'mismatch');
  assert.equal(enrollmentWrites.length, 0);

  const matched = await verify(' paidcode123 ');
  assert.equal(matched.body.request.status, 'approved');
  assert.equal(matched.body.request.verifiedBy, 'admin-1');
  assert.ok(matched.body.request.verifiedAt instanceof Date);
  assert.deepEqual(enrollmentWrites[0].filter, {
    userId: 'student-1',
    courseId: 'html-course',
  });
  assert.deepEqual(enrollmentWrites[0].update.$set, {
    paymentStatus: 'paid',
    accessType: 'premium',
  });
  assert.deepEqual(userWrites[0], {
    filter: { _id: 'student-1' },
    update: { $addToSet: { enrolledCourses: 'html-course' } },
  });
});
