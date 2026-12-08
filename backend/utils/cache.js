const NodeCache = require('node-cache');

const DOCTORS_CACHE_KEY = 'doctors:all';

// 60-second TTL cache for doctor directory responses
const doctorCache = new NodeCache({ stdTTL: 60 });

module.exports = {
  doctorCache,
  DOCTORS_CACHE_KEY
};
