const { DataTypes } = require('sequelize');
const sequelize = require('../database');

module.exports = sequelize.define('UserInterest', {
  user_id: { type: DataTypes.INTEGER, primaryKey: true },
  category_id: { type: DataTypes.INTEGER, primaryKey: true }
}, {
  tableName: 'user_interests',
  timestamps: false
});