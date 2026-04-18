const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  _id: mongoose.Schema.Types.ObjectId,
  first_name: String,
  last_name: String,
  location: String,
  description: String,
  occupation: String
});

module.exports = mongoose.model('User', userSchema);
