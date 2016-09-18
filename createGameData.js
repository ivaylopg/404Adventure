yaml = require('js-yaml');
fs   = require('fs');

// Get document, or throw exception on error
try {
  var doc = yaml.safeLoad(fs.readFileSync('./example/gameData.yaml', 'utf8'));
  doc = "var gameData = " + JSON.stringify(doc);
  fs.writeFile("./example/gameData.js", doc, function(err) {
    if(err) {
      console.log(err);
      return;
    }
    console.log("Created gameData.js");
  });
} catch (e) {
  console.log(e);
}
