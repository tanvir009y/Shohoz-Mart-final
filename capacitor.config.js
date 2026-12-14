/** @type {import('@capacitor/cli').CapacitorConfig} */
const config = {
appId: 'com.shohozmart.admin',
appName: 'Shohoz Admin',
webDir: 'out',
server: {
url: 'https://YOUR-ACTUAL-VERCEL-URL.vercel.app/admin',
cleartext: true,
},
};

module.exports = config;