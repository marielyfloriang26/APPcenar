
const path = require('path');
const dotenv = require('dotenv');
const env = process.env.NODE_ENV || 'development';
dotenv.config({ path: path.join(__dirname, '..', `.env.${env}`) });
dotenv.config({ path: path.join(__dirname, '..', '.env') });
module.exports = env;
