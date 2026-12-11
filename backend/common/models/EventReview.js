const { DataTypes } = require('sequelize');
const sequelize = require('../database');
const User = require('./User');
const Event = require('./Event');

const EventReview = sequelize.define('EventReview', {
  review_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  event_id: { type: DataTypes.INTEGER, allowNull: false },
  user_id: { type: DataTypes.INTEGER, allowNull: false },
  rating: { type: DataTypes.SMALLINT, allowNull: false },
  comment: { type: DataTypes.TEXT, allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false }
}, {
  tableName: 'event_reviews',
  timestamps: false
});

EventReview.belongsTo(User, { foreignKey: 'user_id', as: 'author' });
EventReview.belongsTo(Event, { foreignKey: 'event_id', as: 'event' });
module.exports = EventReview;