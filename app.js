const express = require('express');
const app = express();

app.get('/', (req, res) => {
  res.send('v1 hello kubernetes');
});

app.listen(3000, () => console.log('server started'));