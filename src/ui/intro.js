// Startanimation: endet von selbst, Klick oder Taste überspringt
const video = document.querySelector('video');
const done = () => window.close();
video.addEventListener('ended', done);
video.addEventListener('error', done);
addEventListener('click', done);
addEventListener('keydown', done);
