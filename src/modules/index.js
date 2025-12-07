/**
 * Modules Index
 * 
 * Central export point for all application modules.
 * Provides clean access to modular components.
 */

module.exports = {
  medicalReports: require('./medical-reports'),
  processing: require('./processing'),
  storage: require('./storage')
};