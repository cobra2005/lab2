const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const User = require('./userModel');
const Photo = require('./photoModel');
const SchemaInfo = require('./schemaInfo');

// Setup MongoDB connection
const mongoUrl = 'mongodb://127.0.0.1:27017/photo-sharing';

mongoose.connect(mongoUrl).then(async () => {
  console.log('Connected to MongoDB. Loading data...');

  try {
    const modelsDataPath = path.join(__dirname, '../../frontend/src/modelData/models.js');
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
    console.log('Users loaded.');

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
    console.log('Photos and comments loaded.');

  } catch (err) {
    console.error('Error loading data:', err);
  } finally {
    mongoose.disconnect();
  }
}).catch(err => {
  console.error('Could not connect to database', err);
});
