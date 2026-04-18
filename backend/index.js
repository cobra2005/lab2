const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
require('dotenv').config();

const User = require('./db/userModel');
const Photo = require('./db/photoModel');
const SchemaInfo = require('./db/schemaInfo');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 8081;

const initDb = async () => {
  try {
    const modelsDataPath = path.join(__dirname, '../frontend/src/modelData/models.js');
    let modelsCode = fs.readFileSync(modelsDataPath, 'utf8');
    modelsCode = modelsCode.replace('export default models;', 'module.exports = models;');

    const moduleObj = { exports: {} };
    const context = vm.createContext({ module: moduleObj, exports: moduleObj.exports });
    vm.runInContext(modelsCode, context);
    const models = moduleObj.exports;

    await User.deleteMany({});
    await Photo.deleteMany({});
    await SchemaInfo.deleteMany({});
    await SchemaInfo.create({ version: "1.0", load_date_time: new Date() });

    const users = models.userListModel();
    for (const u of users) {
      await User.create(u);
    }

    for (const u of users) {
      const userPhotos = models.photoOfUserModel(u._id);
      for (const p of userPhotos) {
        const photoData = {
          _id: p._id,
          file_name: p.file_name,
          date_time: p.date_time,
          user_id: p.user_id,
          comments: (p.comments || []).map(c => ({
            _id: c._id,
            comment: c.comment,
            date_time: c.date_time,
            user_id: c.user._id
          }))
        };
        await Photo.create(photoData);
      }
    }
    console.log('Database seeded successfully.');
  } catch (err) {
    console.error('Error seeding data:', err);
  }
};

const startServer = async () => {
  let mongoUrl = process.env.MONGO_URI;
  if (!mongoUrl) {
    console.log('No MONGO_URI provided in .env. Falling back to mongodb-memory-server for local dev.');
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const mongoServer = await MongoMemoryServer.create();
    mongoUrl = mongoServer.getUri();
    console.log('Started in-memory MongoDB at', mongoUrl);
  }

  await mongoose.connect(mongoUrl);
  console.log('Connected to MongoDB');

  // Always seed data on start up for simplicity if using memory server
  if (!process.env.MONGO_URI) {
    await initDb();
  }

  app.get('/test', (req, res) => res.send('Backend is running!'));

  app.get('/user/list', async (req, res) => {
    try {
      const users = await User.find({}, '_id first_name last_name').lean();

      const usersWithStats = await Promise.all(users.map(async (user) => {
        const photoCount = await Photo.countDocuments({ user_id: user._id });
        const commentsCount = await Photo.aggregate([
          { $unwind: "$comments" },
          { $match: { "comments.user_id": user._id } },
          { $count: "count" }
        ]);

        return {
          ...user,
          photoCount,
          commentCount: commentsCount.length > 0 ? commentsCount[0].count : 0
        };
      }));
      res.json(usersWithStats);
    } catch (err) {
      console.error(err);
      res.status(500).send('Internal server error');
    }
  });

  app.get('/user/:id', async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).send('Invalid user ID');
      }
      const user = await User.findById(req.params.id, '_id first_name last_name location description occupation');
      if (!user) return res.status(400).send('User not found');
      res.json(user);
    } catch (err) {
      res.status(500).send('Internal server error');
    }
  });

  app.get('/photosOfUser/:id', async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).send('Invalid user ID');
      }

      // Validate user exists
      const userExists = await User.findById(req.params.id);
      if (!userExists) return res.status(400).send('User not found');

      const photos = await Photo.find({ user_id: req.params.id }).lean();

      // Format photos as required
      const result = [];
      for (let photo of photos) {
        const formattedPhoto = {
          _id: photo._id,
          user_id: photo.user_id,
          file_name: photo.file_name,
          date_time: photo.date_time,
          comments: []
        };

        if (photo.comments && photo.comments.length > 0) {
          for (let comment of photo.comments) {
            const commentUser = await User.findById(comment.user_id, '_id first_name last_name').lean();
            formattedPhoto.comments.push({
              _id: comment._id,
              comment: comment.comment,
              date_time: comment.date_time,
              user: commentUser
            });
          }
        }
        result.push(formattedPhoto);
      }
      res.json(result);
    } catch (err) {
      console.error(err);
      res.status(500).send('Internal server error');
    }
  });

  app.get('/commentsOfUser/:id', async (req, res) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).send('Invalid user ID');
      }

      const userExists = await User.findById(req.params.id);
      if (!userExists) return res.status(400).send('User not found');

      const photos = await Photo.find({ "comments.user_id": req.params.id }).lean();

      const results = [];
      for (const photo of photos) {
        for (const comment of photo.comments) {
          if (comment.user_id.toString() === req.params.id) {
            results.push({
              _id: comment._id,
              comment: comment.comment,
              date_time: comment.date_time,
              photo_id: photo._id,
              file_name: photo.file_name
            });
          }
        }
      }

      res.json(results);
    } catch (err) {
      console.error(err);
      res.status(500).send('Internal server error');
    }
  });

  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
};

startServer();
