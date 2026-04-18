import models from "../modelData/models";

/**
 * fetchModel - Fetch a model from the web server.
 *
 * @param {string} url      The URL to issue the GET request.
 * @returns {Promise}       A Promise that resolves with the response data.
 */
function fetchModel(url) {
  return new Promise((resolve, reject) => {
    fetch('http://localhost:8081' + url)
      .then(response => {
        if (!response.ok) {
          return response.text().then(text => reject(new Error(text || response.statusText)));
        }
        return response.json();
      })
      .then(data => {
        resolve(data);
      })
      .catch(error => {
        reject(error);
      });
  });
}

export default fetchModel;
