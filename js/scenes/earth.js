/*
 * earth: the earth right now. the day/night terminator and the twilight bands are worked out
 * from the current time (solar declination and the equation of time), so the dark side is where
 * it is night at this moment; city lights come on there. the side panel lists where the sun is
 * rising and setting now. drag or flick to turn the globe (it keeps spinning and slows down), wheel or pinch to zoom with the page put away (or the +/− bottom right); hover or tap a city for its name, or click a name in the side lists to turn the globe to it; it sits still otherwise and repaints every 20 s. coastlines: natural earth 1:110m land,
 * simplified (public domain).
 *
 * visitors can add their own city ("add your city", bottom right). the box only accepts a place
 * from a gazetteer (data/cities.txt: geonames places of 10,000+ people, loaded when you start
 * typing), and the worker in /worker stores only its id, so no free text ever reaches the map.
 * everyone's cities come back from the worker and are drawn in their own color.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "earth", BG = "#04070d", ZMAX = 3.5, GCMAX = 2400;
  // the worker (see /worker): set once it's deployed. empty means no city box and no visitors' cities
  const API = window.RL_HOME_API || "https://home-cities.robertlewison.workers.dev";
  const GUEST = [150, 225, 255];                       // visitors' cities: a cool blue against the warm lights
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const LAND = [[-45,-78,-43.5,-80,-54,-80.5,-48.5,-78,-45,-78],[-68.5,-71,-69,-72,-71,-72.5,-75,-71.5,-72,-71,-71.5,-69.5,-70.5,-69,-68.5,-71],[-58.5,-64,-62,-65,-62,-66,-65.5,-68,-62,-70.5,-61,-73.5,-70.5,-76.5,-77,-76.5,-73.5,-78,-78,-78.5,-78,-79,-58,-83,-28.5,-80.5,-29.5,-79.5,-35.5,-79.5,-35.5,-78,-17.5,-75,-15.5,-74.5,-16.5,-74,-15.5,-73,-7,-71,0,-71.5,7.5,-70,11,-71,13.5,-70,27,-70.5,34,-68.5,38.5,-70,54.5,-66,61.5,-68,69,-68,69.5,-69,68,-70.5,69,-70.5,68,-72,70,-72.5,74,-70,88,-66,96,-67.5,99.5,-67,103,-65.5,106,-67,113.5,-66,120,-67.5,135,-66,135,-65.5,137.5,-67,145.5,-67,149,-68.5,171,-71.5,169.5,-73.5,163.5,-76,164.5,-78,167,-79,162,-79,160,-81,169.5,-84,180,-84.5,180,-90,-180,-90,-180,-84.5,-179,-84,-170,-84,-158,-85.5,-143,-85,-153.5,-83.5,-153,-82,-157,-81,-146.5,-80.5,-155.5,-79,-158,-78,-158.5,-77,-151.5,-77.5,-146,-76.5,-146,-75.5,-145,-75,-114,-73.5,-112.5,-74.5,-100.5,-75.5,-103.5,-72.5,-75,-74,-67.5,-72.5,-68.5,-69.5,-67.5,-67.5,-63,-64.5,-58,-63.5,-58.5,-64],[-68,-54,-65,-54.5,-69,-55.5,-74.5,-53,-71,-54,-69.5,-52.5,-68,-54],[145.5,-41,148.5,-41,148,-43,146,-43.5,144.5,-41,145.5,-41],[173,-41,174,-41.5,173,-44,169.5,-46.5,166.5,-46,173,-41],[174.5,-36,177,-38,178.5,-37.5,175,-41.5,174,-39.5,174.5,-37.5,172.5,-34.5,174.5,-36],[50,-13.5,50.5,-15.5,47,-25,44,-25,43.5,-22,44.5,-20,44.5,-16,47.5,-14.5,49,-12,50,-13.5],[143.5,-14,145.5,-15,146.5,-19,149,-20.5,153,-26,153,-31.5,150,-37.5,146.5,-39,145,-38,143.5,-39,140.5,-38,138,-35.5,138,-34.5,137,-35.5,138,-33,136,-35,134.5,-32.5,131.5,-31.5,118,-35,115,-34,115.5,-31.5,113.5,-26,114,-26.5,113.5,-24.5,114,-22,114,-22.5,121,-19.5,125.5,-14,129.5,-15,130.5,-12.5,132.5,-12,132.5,-11,136.5,-12,135.5,-15,140,-17.5,142,-11,143.5,-14],[124.5,-10,123.5,-10,124,-9.5,127.5,-8.5,124.5,-10],[108.5,-7,111,-6.5,115.5,-8.5,108.5,-8,105.5,-7,106,-6,108.5,-7],[152,-5.5,150,-6.5,148.5,-5.5,151,-5.5,151.5,-4,152.5,-4.5,152,-5.5],[134,-1,135.5,-3.5,138.5,-1.5,144.5,-4,147.5,-6,147,-7.5,150.5,-10.5,148,-10,144.5,-7.5,142.5,-9.5,137.5,-8.5,138.5,-7.5,138,-5.5,133.5,-3.5,133,-4,132,-3,133.5,-2,130.5,-1,134,-1],[125,1.5,123.5,0,120,0,121,-1.5,123.5,-0.5,121.5,-2,123,-5.5,121.5,-4.5,121,-2.5,120.5,-5.5,119.5,-5.5,119,-3,120,0.5,125,1.5],[106,-6,102.5,-4,95.5,5.5,97.5,5,104,0,103.5,-0.5,106,-3,106,-6],[118,2,119,1,118,1,116,-4,110,-3,109,-0.5,109.5,2,113,3,116.5,7,119,5.5,117.5,3,118,2],[126.5,8.5,125.5,5.5,123.5,8,122,7,125.5,10,126.5,8.5],[81,6,80,7,80,10,82,7.5,81,6],[124,10.5,123,9,122.5,9.5,123,11,123.5,10.5,124,11,124,10.5],[121.5,18.5,122.5,17,121.5,14.5,124,14,124,12.5,120,15,121.5,18.5],[-72.5,20,-68.5,18.5,-74,18,-74.5,18.5,-72.5,18.5,-73.5,19.5,-72.5,20],[110.5,18.5,108.5,18.5,108.5,19.5,111,20,110.5,18.5],[-79.5,23,-74,20.5,-78,20,-77,20.5,-78.5,21.5,-82,22.5,-85,22,-82.5,23,-79.5,23],[121,23,120.5,22,120,23.5,121.5,25.5,121,23],[9,41,9.5,39,9,39,8,41,9,41],[141,37,140.5,35,136,33.5,135,34.5,131,34,132,33,131.5,31.5,130,31.5,129.5,33.5,132.5,35.5,135.5,35.5,136.5,37.5,139.5,38,140.5,41,141.5,41.5,142,40,141,37],[9.5,42,9,41.5,8.5,42.5,9.5,43,9.5,42],[144,44,145.5,44.5,145.5,43.5,140,41.5,142,45.5,144,44],[-56,50.5,-57,50,-53.5,49,-53,46.5,-54,48,-55.5,47,-59.5,47.5,-57.5,50.5,-56,51.5,-56,50.5],[143.5,50.5,144.5,49,143,49.5,142.5,48,143.5,46,142,46,141.5,53.5,142.5,54.5,143.5,50.5],[-7,52.5,-10,52,-9.5,54,-6.5,55,-5.5,54.5,-7,52.5],[-3,58.5,-4,57.5,-2,57.5,-3,56,1.5,52.5,1.5,51.5,-5,50,-3.5,51.5,-5.5,52,-4,52.5,-4.5,53.5,-3,54,-5.5,55.5,-6,57,-5,58.5,-3,58.5],[-14.5,66.5,-13.5,65,-18.5,63.5,-23,64,-22,64.5,-24,65,-22,65.5,-24.5,65.5,-14.5,66.5],[-76,67,-77,67.5,-76,68.5,-75,67.5,-76,67],[-175,66.5,-170,66,-172.5,65.5,-173,64.5,-178.5,66,-180,65,-180,69,-175,66.5],[-90.5,69.5,-90.5,68.5,-89,69.5,-87.5,67,-85.5,70,-82.5,69.5,-81.5,69,-81.5,67.5,-86,66.5,-87.5,65,-93,62,-94.5,59,-93,59,-92.5,57,-82.5,55,-82,53.5,-80,51,-78.5,52.5,-80,54.5,-76.5,56.5,-78.5,59,-77.5,60,-78,62.5,-74,62.5,-69.5,61,-69.5,59,-67.5,58,-64.5,60.5,-62,56.5,-57.5,54.5,-55.5,52,-60,50,-66.5,50,-71,47,-65,49,-64,48.5,-65,48,-64.5,46,-61.5,46,-60.5,47,-60,46,-65.5,43.5,-66,44.5,-64.5,45.5,-67,45,-70.5,43,-70,41.5,-73.5,41,-72,41,-74,41,-75,39,-75.5,39.5,-76,37,-76.5,39,-77,38,-75.5,35.5,-81.5,31.5,-80.5,25,-84,30,-89,30.5,-90,29,-94,29.5,-96.5,28.5,-98,22.5,-96.5,19.5,-94.5,18,-92,18.5,-90.5,21,-87,21.5,-89,16,-83.5,15.5,-84,11,-81.5,9,-79.5,9.5,-77,8.5,-75,11,-72,12.5,-71.5,9,-70,12,-68,10.5,-62,10.5,-62.5,10,-57,6,-54,6,-51.5,4,-50,1.5,-50.5,0,-45,-1.5,-44.5,-2.5,-40,-3,-35.5,-5,-34.5,-7.5,-38.5,-13,-41,-22,-47.5,-25,-49,-28.5,-54,-34.5,-56,-35,-58.5,-34,-57,-37,-59,-38.5,-62.5,-39,-62.5,-41,-65,-41,-63.5,-42.5,-67.5,-45.5,-67.5,-46.5,-65.5,-47,-66,-48,-69,-50.5,-68,-52.5,-71,-53,-71,-54,-75,-52.5,-75.5,-48.5,-74,-47,-75.5,-46.5,-74.5,-44,-73,-44.5,-72.5,-42.5,-74.5,-43,-73.5,-37,-71.5,-32.5,-70,-20,-71.5,-17.5,-76,-14.5,-80,-7,-81,-6,-80,-2.5,-81,-2,-81,-1,-77,4,-78,8.5,-79.5,9,-81,7,-85.5,10,-87.5,13.5,-103.5,18.5,-105.5,20,-106,23,-114,31.5,-115,32,-114.5,30,-109.5,23.5,-110,23,-112,24.5,-112.5,26,-115,27.5,-114,28.5,-117.5,33,-120.5,34.5,-124.5,40.5,-124.5,48,-122.5,47,-123,49,-127.5,51,-128,52.5,-134,58,-147,61,-151.5,59,-150.5,61.5,-158.5,56,-165,54.5,-157.5,57.5,-157,59,-162,58.5,-162,59.5,-166,61.5,-164.5,63,-161,64,-161.5,64.5,-161,65,-165,64.5,-168,65.5,-161.5,66,-167,68.5,-156.5,71.5,-136.5,69,-128,70.5,-109,67.5,-108,68,-109,68.5,-108,68.5,-106,69,-101.5,67.5,-97.5,68.5,-96,68,-96,67.5,-94,69,-96.5,70,-95,72,-90.5,69.5],[-114,73,-110,73,-108,71.5,-108.5,73,-106.5,73,-101,69.5,-102.5,69.5,-102.5,69,-116,69,-117.5,70,-112.5,70.5,-118,70.5,-116,71.5,-119.5,71.5,-114,73],[-86.5,73,-86,72.5,-82.5,74,-80.5,72,-78,72.5,-72,71.5,-68,70,-67,69,-69,68.5,-62,67,-64,65,-68,66.5,-64.5,63.5,-65,62.5,-69,63.5,-66,62,-75,64.5,-77.5,64,-78.5,64.5,-78,65.5,-74,65.5,-73,67.5,-79,70,-88.5,70.5,-90,72,-88.5,73.5,-86,74,-86.5,73],[-100.5,74,-97.5,74,-98,73,-96.5,72.5,-96.5,71.5,-102.5,72.5,-100.5,72.5,-101.5,73.5,-100.5,74],[-93,73,-95.5,72,-96,73.5,-90.5,74,-93,73],[-120.5,71.5,-123,71,-126,72,-124,73.5,-125,74.5,-117.5,74,-115.5,73.5,-120.5,71.5],[145,75.5,139,74.5,137,75.5,139,76,145,75.5],[-98.5,76.5,-98,75,-102.5,75.5,-102.5,76.5,-98.5,76.5],[-108,76,-106,76,-106.5,75,-113.5,74.5,-112,75,-117.5,75,-115.5,76.5,-109,75.5,-110.5,76.5,-108,76],[57.5,70.5,51.5,71.5,55.5,75,69,76.5,58.5,74.5,55.5,72.5,57.5,70.5],[-94.5,77,-80,75,-92.5,75,-94,76.5,-97,77,-94.5,77],[107,77,114,76,109.5,74,123,73,123.5,73.5,127,73.5,131.5,71,132.5,72,140,71.5,139,72.5,140.5,73,159,71,161,69.5,168,69.5,169.5,68.5,171,69,170.5,70,178.5,69.5,180,69,180,65,177.5,64.5,179.5,62.5,173.5,61.5,170.5,60,163.5,60,162,58,163,57.5,162,55,157,51,156,57,163.5,61,164.5,62.5,160,60.5,159.5,62,156.5,61.5,154,60,155,59,142,59,135,54.5,140,54,141.5,52,138,46.5,135,43.5,132.5,43.5,127.5,40,129.5,37,129,35,126.5,34.5,126,36.5,127,37,124.5,38,125.5,39.5,121,39,121.5,41,118,39,119,37.5,122.5,37.5,119,35,122,31.5,121.5,28,116,23,111,21.5,110.5,20.5,108.5,21.5,106,20,109.5,13.5,109,11.5,105,8.5,105,10,100,13.5,99,9,103,5.5,104,1.5,101.5,3,100,6.5,98.5,8,99,11.5,97,17,94,16,94.5,18,91.5,23,87,21.5,86.5,20,80.5,16,80,10.5,77.5,8,73.5,16,72.5,21.5,70.5,21,66.5,25.5,57.5,25.5,56.5,27,54.5,26.5,51.5,28,50,30,48,30,51,25,51.5,26,52,24,54,24,56.5,26.5,57,24,60,22.5,55.5,17,43.5,12.5,42.5,17,34.5,28,35,29.5,34,27.5,32.5,30,37,22,37.5,18.5,43.5,12.5,42.5,11.5,44.5,10.5,51,12,51,10.5,47.5,4,39,-4.5,41,-14.5,35,-20,35.5,-23.5,32.5,-25.5,32,-29,26,-34,19.5,-35,18.5,-34,18,-31.5,15,-27,14.5,-22,12,-18,13.5,-10.5,12,-5,9,-1,9.5,3.5,8.5,5,6,4.5,4.5,6.5,-2,4.5,-9,5,-16.5,12,-17.5,14.5,-16,18,-17,22,-14.5,26.5,-9.5,30,-9.5,32.5,-6,36,-2,35,1.5,36.5,9.5,37.5,11,37,10.5,34,19,30.5,21.5,33,29,31,34,31,36,36.5,27.5,36.5,26,39.5,33.5,42,38.5,41,41.5,42,36.5,45,39,47.5,35,46.5,36.5,45,34,44.5,32.5,45.5,33.5,46,30.5,46.5,27.5,42.5,29,41,22.5,40.5,24,37.5,23,38,22.5,36.5,19.5,40.5,19.5,41.5,13,45.5,12.5,44,18.5,40,17,40.5,16,38,15.5,40,9,44.5,3,43,3,42,1,41,0,38.5,-2,36.5,-5.5,36,-9,37,-9.5,43,-1.5,44,-1,46,-4.5,48.5,-1.5,48.5,-2,50,1.5,50,4.5,53,8,53.5,8.5,57,10.5,57.5,11,56.5,9.5,55.5,11,54,19.5,54.5,21.5,55,21.5,57.5,24,57,24.5,58.5,23.5,59,29,60,23,60,21.5,60.5,21.5,63,25.5,65,22,65.5,18,62.5,17,61.5,19,60,17,58.5,16,56,13,55.5,10.5,59.5,8.5,58.5,5.5,58.5,5,62,15,68,24.5,71,28,71,31.5,70.5,30,70,31,69.5,40.5,68,41,67,40,66.5,33,66.5,35,66,35,64.5,37,64,37,65,39.5,64.5,42,66.5,44,66,44.5,67,43.5,68.5,46.5,68.5,47,67.5,45.5,67,46.5,66.5,53.5,69,60,68.5,61,69,60.5,70,68.5,68,69,68.5,67,69.5,66.5,71,69,73,72.5,73,72,71.5,73.5,68.5,71.5,66.5,72.5,66,75,68,73.5,69.5,74.5,70.5,73,71.5,74.5,73,76.5,71,76,72,77.5,72.5,81.5,72,80.5,73.5,87,74,86,74.5,87,75,101,76.5,104.5,77.5,107,77],[-100,78.5,-105,78.5,-104,78.5,-105.5,79.5,-100,78.5],[18.5,79.5,21.5,79,16,77,10.5,79.5,18.5,79.5],[25.5,80.5,27.5,80,23,79.5,17.5,80.5,25.5,80.5],[100,79,91,80.5,96,81.5,100,80,100,79],[-87,79.5,-86,79.5,-91,78,-96.5,80,-92.5,81.5,-87,79.5],[-68.5,83,-62,82.5,-77,79.5,-75.5,78.5,-80.5,76,-89.5,76.5,-88,77,-88.5,78,-85,77.5,-88,78.5,-85,79.5,-87,80.5,-82,80.5,-87.5,80.5,-91.5,82,-68.5,83],[-27,83.5,-21,82.5,-31.5,82,-12,81.5,-20,80,-17.5,80,-19.5,79,-18.5,77,-21.5,76.5,-20,76,-19.5,75,-20.5,75,-19.5,74.5,-23.5,73.5,-22.5,72,-25,72.5,-22,70.5,-25.5,71.5,-26.5,70,-22.5,70,-40,65.5,-43,62.5,-43.5,60,-48.5,61,-51.5,63.5,-54,67,-51,70,-54.5,69.5,-54.5,71,-51.5,70.5,-56,71.5,-54.5,72.5,-58.5,75.5,-68.5,76,-71.5,77,-67,77.5,-73.5,78,-65.5,79.5,-68,80,-62.5,82,-50.5,82.5,-44.5,81.5,-47,82.5,-43.5,83,-27,83.5]];
const CITIES = [
  ["abu dhabi", 24.47, 54.37], ["abuja", 9.09, 7.53], ["accra", 5.55, -0.22], ["addis ababa", 9.04, 38.7],
  ["algiers", 36.77, 3.05], ["amman", 31.95, 35.93], ["amsterdam", 52.35, 4.91], ["andorra la vella", 42.5, 1.52],
  ["ankara", 39.93, 32.86], ["antananarivo", -18.91, 47.51], ["apia", -13.84, -171.74], ["ashgabat", 37.95, 58.38],
  ["asmara", 15.33, 38.93], ["astana", 51.18, 71.43], ["asunción", -25.29, -57.64], ["athens", 37.99, 23.73],
  ["baghdad", 33.34, 44.39], ["baku", 40.4, 49.86], ["bamako", 12.65, -8.0], ["bandar seri begawan", 4.88, 114.93],
  ["bangkok", 13.75, 100.51], ["bangui", 4.37, 18.56], ["banjul", 13.45, -16.59], ["basseterre", 17.3, -62.72],
  ["beijing", 39.93, 116.39], ["beirut", 33.87, 35.51], ["belgrade", 44.82, 20.47], ["belmopan", 17.25, -88.77],
  ["berlin", 52.52, 13.4], ["bern", 46.92, 7.47], ["bishkek", 42.88, 74.58], ["bissau", 11.87, -15.6],
  ["bloemfontein", -29.12, 26.22], ["bogotá", 4.6, -74.09], ["brasília", -15.78, -47.92], ["bratislava", 48.15, 17.12],
  ["brazzaville", -4.26, 15.28], ["bridgetown", 13.1, -59.62], ["brussels", 50.84, 4.33], ["bucharest", 44.44, 26.1],
  ["budapest", 47.5, 19.08], ["buenos aires", -34.6, -58.4], ["cairo", 30.05, 31.25], ["canberra", -35.28, 149.13],
  ["cape town", -33.92, 18.42], ["caracas", 10.5, -66.92], ["castries", 14.0, -61.0], ["chișinău", 47.01, 28.86],
  ["ciudad de la paz", 1.6, 10.82], ["colombo", 6.93, 79.86], ["conakry", 9.53, -13.68], ["copenhagen", 55.68, 12.56],
  ["dakar", 14.72, -17.48], ["damascus", 33.5, 36.3], ["dhaka", 23.73, 90.41], ["dili", -8.56, 125.58],
  ["djibouti", 11.6, 43.15], ["dodoma", -6.16, 35.75], ["doha", 25.29, 51.53], ["dublin", 53.34, -6.25],
  ["dushanbe", 38.56, 68.77], ["east jerusalem", 31.78, 35.23], ["freetown", 8.47, -13.24], ["funafuti", -8.52, 179.22],
  ["gaborone", -24.65, 25.91], ["georgetown", 6.8, -58.17], ["gitega", -3.43, 29.92], ["guatemala city", 14.62, -90.53],
  ["hanoi", 21.04, 105.85], ["harare", -17.82, 31.04], ["havana", 23.13, -82.37], ["helsinki", 60.18, 24.93],
  ["honiara", -9.44, 159.95], ["islamabad", 33.7, 73.16], ["jakarta", -6.17, 106.83], ["jerusalem", 31.78, 35.21],
  ["juba", 4.85, 31.58], ["kabul", 34.52, 69.18], ["kampala", 0.32, 32.58], ["kathmandu", 27.72, 85.31],
  ["khartoum", 15.59, 32.53], ["kigali", -1.95, 30.06], ["kingston", 17.98, -76.77], ["kingstown", 13.15, -61.21],
  ["kinshasa", -4.33, 15.31], ["kuala lumpur", 3.17, 101.7], ["kuwait city", 29.37, 47.98], ["kyiv", 50.44, 30.51],
  ["la paz", -16.5, -68.15], ["libreville", 0.39, 9.46], ["lilongwe", -13.98, 33.78], ["lima", -12.05, -77.05],
  ["lisbon", 38.72, -9.15], ["ljubljana", 46.06, 14.51], ["lobamba", -26.47, 31.2], ["lomé", 6.13, 1.22],
  ["london", 51.5, -0.12], ["luanda", -8.84, 13.23], ["lusaka", -15.41, 28.28], ["luxembourg", 49.61, 6.13],
  ["madrid", 40.4, -3.69], ["majuro", 7.1, 171.38], ["malé", 4.17, 73.5], ["managua", 12.15, -86.27],
  ["manama", 26.24, 50.58], ["manila", 14.61, 120.98], ["maputo", -25.95, 32.59], ["maseru", -29.32, 27.48],
  ["mbabane", -26.31, 31.14], ["mexico city", 19.44, -99.13], ["minsk", 53.9, 27.56], ["mogadishu", 2.07, 45.36],
  ["monaco", 43.74, 7.41], ["monrovia", 6.31, -10.8], ["montevideo", -34.86, -56.17], ["moroni", -11.7, 43.24],
  ["moscow", 55.75, 37.61], ["muscat", 23.61, 58.59], ["n'djamena", 12.12, 15.05], ["nairobi", -1.28, 36.81],
  ["nassau", 25.08, -77.35], ["naypyidaw", 19.77, 96.12], ["new delhi", 28.6, 77.2], ["ngerulmud", 7.5, 134.62],
  ["niamey", 13.52, 2.11], ["nicosia", 35.17, 33.37], ["nouakchott", 18.09, -15.98], ["nuku'alofa", -21.14, -175.22],
  ["oslo", 59.92, 10.75], ["ottawa", 45.42, -75.7], ["ouagadougou", 12.37, -1.53], ["palikir", 6.92, 158.15],
  ["panama city", 8.97, -79.53], ["paramaribo", 5.84, -55.17], ["paris", 48.87, 2.33], ["phnom penh", 11.55, 104.91],
  ["podgorica", 42.47, 19.27], ["port louis", -20.17, 57.5], ["port moresby", -9.46, 147.19], ["port of spain", 10.65, -61.52],
  ["port vila", -17.73, 168.32], ["port-au-prince", 18.54, -72.34], ["porto-novo", 6.5, 2.63], ["prague", 50.09, 14.46],
  ["praia", 14.92, -23.52], ["pretoria", -25.75, 28.19], ["pristina", 42.66, 21.16], ["putrajaya", 2.93, 101.69],
  ["pyongyang", 39.02, 125.75], ["quito", -0.21, -78.5], ["rabat", 34.03, -6.84], ["ramallah", 31.9, 35.2],
  ["reykjavík", 64.15, -21.95], ["riga", 56.95, 24.1], ["riyadh", 24.64, 46.77], ["rome", 41.9, 12.48],
  ["roseau", 15.3, -61.39], ["saint john's", 17.12, -61.85], ["san josé", 9.94, -84.09], ["san marino", 43.94, 12.44],
  ["san salvador", 13.71, -89.2], ["sana'a", 15.36, 44.2], ["santiago", -33.45, -70.67], ["santo domingo", 18.47, -69.9],
  ["sarajevo", 43.85, 18.38], ["seoul", 37.57, 127.0], ["singapore", 1.29, 103.85], ["skopje", 42.0, 21.43],
  ["sofia", 42.69, 23.31], ["south tarawa", 1.34, 173.02], ["sri jayawardenepura kotte", 6.89, 79.9], ["st. george's", 12.05, -61.74],
  ["stockholm", 59.35, 18.1], ["sucre", -19.04, -65.26], ["suva", -18.13, 178.44], ["são tomé", 0.33, 6.73],
  ["taipei", 25.04, 121.57], ["tallinn", 59.43, 24.73], ["tashkent", 41.31, 69.29], ["tbilisi", 41.73, 44.79],
  ["tegucigalpa", 14.1, -87.22], ["tehran", 35.67, 51.42], ["the hague", 52.08, 4.31], ["thimphu", 27.47, 89.64],
  ["tirana", 41.33, 19.82], ["tokyo", 35.69, 139.75], ["tripoli", 32.89, 13.18], ["tunis", 36.8, 10.18],
  ["ulaanbaatar", 47.92, 106.91], ["vaduz", 47.13, 9.52], ["valletta", 35.9, 14.51], ["vatican city", 41.9, 12.45],
  ["victoria", -4.62, 55.45], ["vienna", 48.2, 16.36], ["vientiane", 17.97, 102.6], ["vilnius", 54.68, 25.32],
  ["warsaw", 52.25, 21.0], ["washington, d.c.", 38.9, -77.01], ["wellington", -41.3, 174.78], ["windhoek", -22.57, 17.08],
  ["yamoussoukro", 6.83, -5.27], ["yaoundé", 3.87, 11.51], ["yaren", -0.55, 166.92], ["yerevan", 40.18, 44.51],
  ["zagreb", 45.8, 16.0],
];
  const R2D = 180 / Math.PI, D2R = Math.PI / 180;
  function sun(date) {                                  // subsolar point, degrees
    const start = Date.UTC(date.getUTCFullYear(), 0, 0), N = (date - start) / 864e5;
    const dec = -23.44 * Math.cos(2 * Math.PI / 365 * (N + 10));
    const B = 2 * Math.PI * (N - 81) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
    const hrs = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
    let lon = -15 * (hrs - 12 + eot / 60); lon = ((lon + 540) % 360) - 180;
    return { lat: dec, lon };
  }
  // tables for the moving globe: asin in degrees, and the land mask's row, over sin from -1 to 1
  const ASIN = new Float32Array(4097), ROW = new Int32Array(4097);
  for (let i = 0; i <= 4096; i++) { const a = R2D * Math.asin(Math.min(1, i / 2048 - 1)); ASIN[i] = a; ROW[i] = Math.min(1023, Math.max(0, (90 - a) / 180 * 1024 | 0)) * 2048; }
  function atan2f(y, x) {                              // within about 0.06 degrees
    const ax = Math.abs(x), ay = Math.abs(y), a = Math.min(ax, ay) / (Math.max(ax, ay) || 1), s = a * a;
    let r = ((-0.0464964749 * s + 0.15931422) * s - 0.327622764) * s * a + a;
    if (ay > ax) r = 1.57079637 - r; if (x < 0) r = 3.14159274 - r; return y < 0 ? -r : r;
  }
  const elev = (lat, lon, S) => R2D * Math.asin(Math.sin(lat * D2R) * Math.sin(S.lat * D2R) + Math.cos(lat * D2R) * Math.cos(S.lat * D2R) * Math.cos((lon - S.lon) * D2R));
  const fmtDeg = (v, p, n) => `${Math.abs(v).toFixed(1)}°${v >= 0 ? p : n}`;
  // a click on the globe lands on sea, land, or ice (land above 64°), and each sounds like it. a few
  // places answer differently with a line about the spot; only null island is an achievement.
  // [id, lat, lon, what it says]
  const EGGS = [
    ["nemo", -48.88, -123.39, "point nemo: 2,688 km from the nearest land. no one is ever here"],
    ["deep", 11.37, 142.59, "challenger deep: about 10,935 m straight down"],
    ["summit", 27.99, 86.93, "everest: 8,849 m, the top of the world"],
    ["salt", 31.5, 35.5, "the dead sea: over 430 m below sea level, and still sinking. you'd float"],
    ["null", 0, 0, "null island: 0°, 0°. one weather buoy, and every bad geocode"],
  ];

  // land as an equirectangular mask, drawn once; the globe is then painted pixel by pixel at full
  // resolution (sharp coasts, smooth twilight), and coastlines are stroked as vectors on top
  let MASK = null; const MW = 2048, MH = 1024;
  function mask() {
    if (MASK) return MASK;
    const c = document.createElement("canvas"); c.width = MW; c.height = MH;
    const g = c.getContext("2d"); g.fillStyle = "#fff";
    for (const ring of LAND) {
      g.beginPath();
      for (let i = 0; i < ring.length; i += 2) { const X = (ring[i] + 180) / 360 * MW, Y = (90 - ring[i + 1]) / 180 * MH; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }
      g.closePath(); g.fill();
    }
    const d = g.getImageData(0, 0, MW, MH).data; MASK = new Uint8Array(MW * MH);
    for (let i = 0; i < MW * MH; i++) MASK[i] = d[i * 4] > 127 ? 1 : 0;
    return MASK;
  }
  const scene = {
    accent: "#ffcf6e", bg: BG,
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h; this.wide = w / h > 1.1;
      this.r0 = this.wide ? Math.min(h * 0.44, w * 0.3) : Math.min(w * 0.46, h * 0.3);
      if (this.zoom === undefined) this.zoom = this.zoomTo = 1;
      this.r = Math.round(this.r0 * this.zoom);
      this.cx = Math.round(w / 2); this.cy = Math.round(this.wide ? h * 0.52 : h * 0.6);
      if (this.lam === undefined) { this.lam = sun(new Date()).lon - 50; this.phi = 20; }   // the sunlit side, turned a little towards the dusk
      this.drag = null; this.paintedAt = -1e9; this.dirty = true; this.job = null; this.geo = null; this.blit = null;
      this.sharpen();
      this.stars = []; for (let i = 0; i < 260; i++) { const b = Math.random(); this.stars.push([Math.random() * w, Math.random() * h, b, `rgba(220,230,255,${(0.15 + 0.35 * b).toFixed(2)})`]); }
    },
    // the sharp image: up to two pixels per css pixel, but no wider than GCMAX, so a close zoom costs
    // what a large screen does (and is a little soft until the coastlines, which are vectors, are drawn)
    sharpen() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2, GCMAX / (2 * this.r));
      this.gc = document.createElement("canvas"); this.gc.width = this.gc.height = Math.ceil(2 * this.r * this.dpr);
      this.gx = this.gc.getContext("2d"); this.job = null; this.dirty = true;
    },
    // zoom: 1 to ZMAX, eased; while it moves the last image is stretched, then shaded again at the new size
    zoomBy(f) { this.zoomTo = Math.max(1, Math.min(ZMAX, this.zoomTo * f)); if (document.documentElement.classList.contains("still")) { this.zoom = this.zoomTo; this.rezoom(); this.still(); } },
    rezoom() { this.r = Math.round(this.r0 * this.zoom); this.sharpen(); },
    proj(lat, lon) {
      const p = lat * D2R, l = (lon - this.lam) * D2R, p0 = this.phi * D2R;
      const X = Math.cos(p) * Math.sin(l), Y = Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l);
      const vis = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l);
      return [this.cx + X * this.r, this.cy - Y * this.r, vis];
    },
    // the sphere is shaded pixel by pixel. while it moves, a small image (about one pixel per css
    // pixel of radius) is shaded from a cache of each pixel's latitude and longitude offset, which
    // only changes when the tilt does, so a frame costs one asin a pixel. at rest the full-resolution
    // image is shaded a few rows a frame (under ~6 ms each) and swapped in when done, so nothing stutters.
    shade(d, n, k, X, Y, Z, lat, lon, S) {
      const M = MASK, mx = ((((lon * R2D + 180) % 360) + 360) % 360) / 360 * MW | 0, my = Math.min(MH - 1, (90 - lat * R2D) / 180 * MH | 0);
      const sl = Math.sin(lat), cl = Math.cos(lat);
      this.px(d, k, M[my * MW + mx], sl * S.sd + cl * S.cd * Math.cos(lon - S.SL), Z);
    },
    px(d, k, land, se, Z) {                              // se: sine of the sun's elevation here
      const e = ASIN[((se < -1 ? -1 : se > 1 ? 1 : se) + 1) * 2048 | 0];
      // one brightness curve through the terminator, never rising as the sun goes down: full day
      // under a high sun, dimmer as it sinks, then civil, nautical and astronomical twilight to night.
      // the low sun's light is warm, so near the terminator the colour shifts to amber, but only by
      // trading blue for red, so the band is never brighter than the daylight beside it
      const t = e > 0 ? 0 : e > -18 ? 1 + e / 18 : 0;
      const lit = e > 0 ? 0.52 + 0.48 * (1 - Math.exp(-e / 14)) : 0.18 + 0.34 * t * t;
      const warm = e > 12 || e < -8 ? 0 : e > 0 ? 1 - e / 12 : 1 + e / 8;
      const r0 = land ? 86 : 16, g0 = land ? 112 : 44, b0 = land ? 79 : 74, limb = 0.8 + 0.2 * Z;
      const r = (r0 * lit + 6 * (1 - lit)) * limb, g = (g0 * lit + 9 * (1 - lit)) * limb, b = (b0 * lit + 26 * (1 - lit)) * limb;
      const w = (land ? 0.55 : 0.3) * warm * warm, y = 0.3 * r + 0.55 * g + 0.15 * b;   // amber at the same luminance
      d[k] = r + (y * 1.55 - r) * w; d[k + 1] = g + (y * 0.95 - g) * w; d[k + 2] = b + (y * 0.45 - b) * w; d[k + 3] = 255;
    },
    sunT(S) { return { sd: Math.sin(S.lat * D2R), cd: Math.cos(S.lat * D2R), SL: S.lon * D2R }; },
    paintMoving(S) {
      mask();
      const n = Math.max(64, Math.min(Math.ceil(this.gc.width / 2), Math.round(this.r * 1.1), 560)), N = n * n;
      let G = this.geo;
      if (!G || G.n !== n) {                             // each pixel's point on the sphere, as seen; fixed for a size
        const R = n / 2; G = this.geo = { n, X: new Float32Array(N), Y: new Float32Array(N), Z: new Float32Array(N) };
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
          const X = (i + 0.5 - R) / R, Y = (R - j - 0.5) / R, rr = X * X + Y * Y, q = j * n + i;
          G.Z[q] = rr > 1 ? -1 : Math.sqrt(1 - rr); G.X[q] = X; G.Y[q] = Y;
        }
      }
      if (!this.small || this.small.width !== n) { this.small = document.createElement("canvas"); this.small.width = this.small.height = n; this.sx = this.small.getContext("2d"); this.simg = this.sx.createImageData(n, n); }
      // tilt by phi, then everything else without trig: sin(lat) is the tilted y, the sun's height
      // is a dot product, and the mask needs lat and lon, from a table and a fast atan2
      const d = this.simg.data, T = this.sunT(S), c = this.lam * D2R - T.SL, cc = Math.cos(c), sc = Math.sin(c);
      const p0 = this.phi * D2R, sp0 = Math.sin(p0), cp0 = Math.cos(p0), M = MASK;
      const shift = ((this.lam + 180) / 360 * MW) % MW + 2 * MW, kx = MW / (2 * Math.PI);
      for (let q = 0; q < N; q++) {
        const k = q * 4, Z = G.Z[q];
        if (Z < 0) { d[k + 3] = 0; continue; }
        const X = G.X[q], Y = G.Y[q], sl = Y * cp0 + Z * sp0, zc = Z * cp0 - Y * sp0;
        const row = ROW[((sl + 1) * 2048) | 0], col = ((atan2f(X, zc) * kx + shift) | 0) % MW;
        this.px(d, k, M[row + col], sl * T.sd + T.cd * (zc * cc - X * sc), Z);
      }
      this.sx.putImageData(this.simg, 0, 0);
      this.blit = this.small; this.job = null;          // drawn straight to the screen until the sharp one is ready
    },
    paintFull(S, budget) {                               // returns true once the full image is in place
      mask();
      const n = this.gc.width;
      if (!this.job || this.job.n !== n) this.job = { n, img: this.gx.createImageData(n, n), j: 0, lam: this.lam, phi: this.phi, T: this.sunT(S) };
      const J = this.job, d = J.img.data, R = n / 2, p0 = J.phi * D2R, sp0 = Math.sin(p0), cp0 = Math.cos(p0), L0 = J.lam * D2R, t0 = performance.now();
      while (J.j < n) {
        const j = J.j++;
        for (let i = 0; i < n; i++) {
          const X = (i + 0.5 - R) / R, Y = (R - j - 0.5) / R, rr = X * X + Y * Y, k = (j * n + i) * 4;
          if (rr > 1) { d[k + 3] = 0; continue; }
          const Z = Math.sqrt(1 - rr);
          this.shade(d, n, k, X, Y, Z, Math.asin(Y * cp0 + Z * sp0), L0 + Math.atan2(X, Z * cp0 - Y * sp0), J.T);
        }
        if (budget && (j & 7) === 7 && performance.now() - t0 > budget) return false;
      }
      this.gx.putImageData(J.img, 0, 0); this.job = null; this.blit = this.gc;
      return true;
    },
    draw(t, now) {
      if (this.zoom !== this.zoomTo) {
        const k = 1 - Math.exp(-Math.min(0.1, Math.max(0, t - (this.lastT === undefined ? t : this.lastT))) * 9);
        this.zoom += (this.zoomTo - this.zoom) * k;
        if (Math.abs(this.zoom - this.zoomTo) < 0.004) { this.zoom = this.zoomTo; this.rezoom(); }
        else { this.r = Math.round(this.r0 * this.zoom); this.zooming = true; }
      } else this.zooming = false;
      const { x, w, h, r, cx, cy } = this, S = sun(now);
      // momentum: after a flick the globe keeps turning, slowing like a real one on its stand
      const dt = this.lastT === undefined ? 0 : Math.min(0.1, Math.max(0, t - this.lastT)); this.lastT = t;
      if (!this.drag && this.spin) {
        this.lam -= this.spin.l * dt; this.phi = Math.max(-80, Math.min(80, this.phi + this.spin.p * dt));
        const k = Math.exp(-dt * 0.9); this.spin.l *= k; this.spin.p *= Math.exp(-dt * 3);
        if (Math.abs(this.spin.l) < 1.5 && Math.abs(this.spin.p) < 1.5) { this.spin = null; this.dirty = true; }
      }
      if (this.aim && !this.drag) {                     // turning to face a city someone just added
        const A = this.aim, k = 1 - Math.exp(-dt * 3.2);
        let dl = ((A.lam - this.lam + 540) % 360) - 180;
        this.lam += dl * k; this.phi += (A.phi - this.phi) * k;
        if (Math.abs(dl) < 0.3 && Math.abs(A.phi - this.phi) < 0.3) { this.aim = null; this.dirty = true; }
      }
      if (API && !this.loading && (this.loadedAt === undefined || t - this.loadedAt > 300)) this.load(t);
      if (this.drag || this.spin || this.aim) { this.paintMoving(S); this.dirty = true; }
      else if (!this.zooming && (this.dirty || this.job || t - this.paintedAt > 20)) {
        if (this.dirty) { this.job = null; this.dirty = false; }
        if (!this.blit && !this.stillNow) this.paintMoving(S);   // something to show while the sharp one is shaded
        if (this.paintFull(S, this.stillNow ? 0 : 6)) this.paintedAt = t;
      }
      x.fillStyle = BG; x.fillRect(0, 0, w, h);
      for (const [sx, sy, b, col] of this.stars) { x.fillStyle = col; x.fillRect(sx, sy, b > 0.8 ? 1.6 : 1, b > 0.8 ? 1.6 : 1); }
      x.imageSmoothingEnabled = true; if (this.blit) x.drawImage(this.blit, cx - r, cy - r, 2 * r, 2 * r);
      // graticule and coastlines, visible stretches only, as vectors
      const lines = (pts) => { x.beginPath(); let on = false; for (const [lat, lon] of pts) { const [a, b, v] = this.proj(lat, lon); if (v > 0) { on ? x.lineTo(a, b) : x.moveTo(a, b); on = true; } else on = false; } x.stroke(); };
      x.strokeStyle = "rgba(160,200,255,0.09)"; x.lineWidth = 1;
      for (let lon = -180; lon < 180; lon += 30) { const P = []; for (let lat = -90; lat <= 90; lat += 3) P.push([lat, lon]); lines(P); }
      for (let lat = -60; lat <= 60; lat += 30) { const P = []; for (let lon = -180; lon <= 180; lon += 3) P.push([lat, lon]); lines(P); }
      x.strokeStyle = "rgba(220,235,200,0.4)"; x.lineWidth = 0.8;
      for (const ring of LAND) { const P = []; for (let i = 0; i <= ring.length; i += 2) P.push([ring[(i % ring.length) + 1], ring[i % ring.length]]); lines(P); }
      // city lights on the night side
      const rising = [], setting = [], S2 = sun(new Date(now.getTime() + 6e5)), hits = [];
      for (const [name, lat, lon] of CITIES) {
        const e = elev(lat, lon, S), [a, b, v] = this.proj(lat, lon);
        if (Math.abs(e + 0.8) < 4) (elev(lat, lon, S2) > e ? rising : setting).push([Math.abs(e + 0.8), name, lat, lon]);
        if (v <= 0.05) continue;
        hits.push([a, b, name, "255,214,120", null]);
        if (e < -4) {
          const g = x.createRadialGradient(a, b, 0, a, b, 7);
          g.addColorStop(0, "rgba(255,214,120,0.95)"); g.addColorStop(1, "rgba(255,180,80,0)");
          x.fillStyle = g; x.fillRect(a - 7, b - 7, 14, 14);
        } else this.dot(a, b, "255,230,170");          // daylight: a bright dot on a dark halo, so it reads on land and sea
      }
      // visitors' cities, in blue; one just added says its name for a few seconds, then only on hover
      const seen = new Set(CITIES.map((c) => c[0]));
      x.font = `${Math.max(11, Math.min(13, h * 0.015))}px ${MONO}`; x.textAlign = "left";
      for (const g of this.guests || []) {
        const nm = g.name.toLowerCase(), e = elev(g.lat, g.lon, S), [a, b, v] = this.proj(g.lat, g.lon);
        if (!seen.has(nm)) { seen.add(nm); if (Math.abs(e + 0.8) < 4) (elev(g.lat, g.lon, S2) > e ? rising : setting).push([Math.abs(e + 0.8), nm]); }
        if (v <= 0.05) continue;
        hits.push([a, b, place(g) + (g.by && g.by.length ? " · " + g.by.join(", ") : ""), GUEST.join(","), g.id]);
        if (e < -4) {
          const gr = x.createRadialGradient(a, b, 0, a, b, 8);
          gr.addColorStop(0, `rgba(${GUEST},0.95)`); gr.addColorStop(1, `rgba(${GUEST},0)`);
          x.fillStyle = gr; x.fillRect(a - 8, b - 8, 16, 16);
        } else this.dot(a, b, GUEST.join(","));
        x.strokeStyle = `rgba(${GUEST},0.55)`; x.lineWidth = 1; x.beginPath(); x.arc(a, b, 4.5, 0, 7); x.stroke();
        if (g.id === this.fresh && this.freshAt !== undefined && t - this.freshAt < 6) {
          const q = ((t - this.freshAt) % 2) / 2, al = Math.min(1, (6 - (t - this.freshAt)) / 1.5);
          x.strokeStyle = `rgba(${GUEST},${(0.8 * (1 - q) * al).toFixed(2)})`; x.beginPath(); x.arc(a, b, 5 + 22 * q, 0, 7); x.stroke();
          x.globalAlpha = al;
          x.fillStyle = "rgba(4,7,13,0.6)"; const tw = x.measureText(nm).width; x.fillRect(a + 8, b - 9, tw + 8, 16);
          x.fillStyle = `rgb(${GUEST})`; x.fillText(nm, a + 12, b + 3);
          x.globalAlpha = 1;
        }
      }
      // a city picked from the lists in the gutters: a ring and its name while the globe turns to it, and a few seconds after
      const P = this.picked;
      if (P && (P.t === null ? this.stillNow : t - P.t < 5)) {
        const [a, b, v] = this.proj(P.lat, P.lon), al = P.t === null ? 1 : Math.min(1, (5 - (t - P.t)) / 1.5);
        if (v > 0.05) {
          const tw = x.measureText(P.name).width, lx0 = a + 12 + tw + 8 > w ? a - 16 - tw : a + 8;
          x.globalAlpha = al; x.strokeStyle = `rgba(${P.rgb},0.9)`; x.lineWidth = 1; x.beginPath(); x.arc(a, b, 6, 0, 7); x.stroke();
          x.fillStyle = "rgba(4,7,13,0.72)"; x.fillRect(lx0, b - 9, tw + 8, 16);
          x.fillStyle = `rgb(${P.rgb})`; x.fillText(P.name, lx0 + 4, b + 3); x.globalAlpha = 1;
        }
      } else this.picked = null;
      // the city under the pointer (or a tap) gets its name; visitors' cities win ties
      if (this.hover && !this.drag && !this.spin) {
        let best = null, bd = this.hover.touch ? 22 : 12;
        for (const H of hits) { const dd = Math.hypot(H[0] - this.hover.x, H[1] - this.hover.y) - (H[4] ? 2 : 0); if (dd < bd) { bd = dd; best = H; } }
        if (best) {
          const [a, b, label, rgb] = best, tw = x.measureText(label).width, lx0 = a + 12 + tw + 8 > w ? a - 16 - tw : a + 8;
          x.strokeStyle = `rgba(${rgb},0.9)`; x.lineWidth = 1; x.beginPath(); x.arc(a, b, 6, 0, 7); x.stroke();
          x.fillStyle = "rgba(4,7,13,0.72)"; x.fillRect(lx0, b - 9, tw + 8, 16);
          x.fillStyle = `rgb(${rgb})`; x.fillText(label, lx0 + 4, b + 3);
        }
      }
      this.drawMarks(t);
      x.strokeStyle = "rgba(140,200,255,0.35)"; x.lineWidth = 1.5; x.beginPath(); x.arc(cx, cy, r + 1, 0, 7); x.stroke();
      // the readout, in the left gutter
      const lx = Math.max(14, w * 0.02), fs = Math.max(12, Math.min(14, h * 0.016)), top = this.wide ? h * 0.16 : h * 0.06;
      x.textAlign = "left";
      x.font = `italic ${Math.round(fs * 1.7)}px ${SERIF}`; x.fillStyle = "rgba(240,236,226,0.85)";
      x.fillText(now.toISOString().slice(11, 16) + " utc", lx, top);
      x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(200,215,235,0.55)";
      x.fillText(`sun overhead at ${fmtDeg(S.lat, "n", "s")}, ${fmtDeg(S.lon, "e", "w")}`, lx, top + fs * 1.8);
      // every city named in the gutters is a link: picking one turns the globe to it (see pickList)
      this.rows = [];
      const row = (name, lat, lon, rgb, ax, ay) => {
        const tw = x.measureText(name).width, x0 = x.textAlign === "right" ? ax - tw : ax;
        this.rows.push({ x0: x0 - 4, x1: x0 + tw + 4, y0: ay - fs, y1: ay + fs * 0.45, name, lat, lon, rgb });
        x.fillText(name, ax, ay);
      };
      const list = (L, title, y) => {
        x.fillStyle = "#ffcf6e"; x.fillText(title, lx, y);
        x.fillStyle = "rgba(220,228,240,0.7)";
        const top = L.sort((a, b) => a[0] - b[0]).slice(0, this.wide ? 6 : 3);
        if (!top.length) x.fillText("nowhere on my list", lx + fs, y + fs * 1.5);
        top.forEach((v, i) => row(v[1], v[2], v[3], "255,214,120", lx + fs, y + (i + 1) * fs * 1.5));
        return y + (Math.max(1, top.length) + 2) * fs * 1.5;
      };
      const y = list(rising, "sunrise now", top + fs * 4.5);
      list(setting, "sunset now", y);
      // the right gutter: who has been here lately
      if (this.wide && this.guests && this.guests.length) {
        const rx = w - Math.max(14, w * 0.02); x.textAlign = "right";
        x.fillStyle = `rgb(${GUEST})`; x.fillText(this.guests.length === 1 ? "1 city added by visitors" : `${this.guests.length} cities added by visitors`, rx, top + fs * 4.5);
        x.fillStyle = "rgba(220,228,240,0.7)";
        this.guests.slice(0, 8).forEach((g, i) => row(place(g) + (g.by && g.by[0] ? " · " + g.by[0] : ""), g.lat, g.lon, GUEST.join(","), rx, top + fs * 4.5 + (i + 1) * fs * 1.5));
        x.textAlign = "left";
      }
    },
    // the screen point (css px) to latitude and longitude, or null off the globe; the inverse of proj
    pick(sx, sy) {
      const X = (sx - this.cx) / this.r, Y = (this.cy - sy) / this.r, rr = X * X + Y * Y;
      if (rr > 1) return null;
      const Z = Math.sqrt(1 - rr), p0 = this.phi * D2R, sp0 = Math.sin(p0), cp0 = Math.cos(p0);
      const lat = R2D * Math.asin(Y * cp0 + Z * sp0), lon = ((this.lam + R2D * Math.atan2(X, Z * cp0 - Y * sp0)) % 360 + 540) % 360 - 180;
      return [lat, lon];
    },
    tap(sx, sy, touch) {
      const at = this.pick(sx, sy); if (!at) return;
      let egg = null, bd = touch ? 18 : 10;
      for (const E of EGGS) { const [a, b, v] = this.proj(E[1], E[2]); const dd = Math.hypot(a - sx, b - sy); if (v > 0 && dd < bd) { bd = dd; egg = E; } }
      mask();
      const [lat, lon] = egg ? [egg[1], egg[2]] : at;
      const land = MASK[Math.min(MH - 1, (90 - lat) / 180 * MH | 0) * MW + ((lon + 180) / 360 * MW | 0) % MW];
      const kind = egg ? egg[0] : land ? (Math.abs(lat) > 64 ? "ice" : "land") : "sea";
      this.marks = (this.marks || []).filter((m) => this.lastT - m.t < 2).concat([{ lat, lon, kind: egg ? (egg[0] === "summit" ? "ice" : "sea") : kind, t: this.lastT || 0 }]);
      this.tapped = { kind, n: (this.tapped ? this.tapped.n : 0) + 1 };
      if (egg) { this.note = { egg, t: this.lastT || 0 }; if (egg[0] === "null" && window.RLAch) RLAch.unlock("null"); }
    },
    // ripples on water, a puff of dust on land or snow, where the globe was touched; and an egg's line
    drawMarks(t) {
      const x = this.x;
      for (const m of this.marks || []) {
        const q = (t - m.t) / 1.4; if (q < 0 || q > 1) continue;
        const [a, b, v] = this.proj(m.lat, m.lon); if (v <= 0.05) continue;
        if (m.kind === "sea") {
          for (const k of [0, 0.28]) { const u = q - k; if (u <= 0) continue; x.strokeStyle = `rgba(170,215,255,${(0.7 * (1 - u)).toFixed(2)})`; x.lineWidth = 1; x.beginPath(); x.ellipse(a, b, 3 + 20 * u, (3 + 20 * u) * (0.35 + 0.65 * v), 0, 0, 7); x.stroke(); }
        } else {
          const col = m.kind === "ice" ? "235,245,255" : "214,186,130";
          for (let i = 0; i < 7; i++) { const g = i * 0.9 + m.lat, rr = 2 + 13 * Math.sqrt(q) * (0.6 + 0.4 * Math.sin(g * 3.1)); x.fillStyle = `rgba(${col},${(0.8 * (1 - q)).toFixed(2)})`; x.fillRect(a + rr * Math.cos(g) - 1, b + rr * Math.sin(g) * 0.7 - 1 - 4 * q, 2, 2); }
        }
      }
      const N = this.note; if (!N) return;
      const age = t - N.t; if (age > 5) { this.note = null; return; }
      const [a, b, v] = this.proj(N.egg[1], N.egg[2]); if (v <= 0.05) return;
      const al = Math.min(1, age * 4, (5 - age) * 1.5), label = N.egg[3], tw = x.measureText(label).width, lx0 = a + 14 + tw + 8 > this.w ? a - 16 - tw : a + 10;
      x.strokeStyle = `rgba(255,207,110,${(0.9 * al).toFixed(2)})`; x.lineWidth = 1; x.beginPath(); x.arc(a, b, 5 + 2 * Math.sin(age * 4), 0, 7); x.stroke();
      x.fillStyle = `rgba(4,7,13,${(0.78 * al).toFixed(2)})`; x.fillRect(lx0, b - 9, tw + 8, 16);
      x.fillStyle = `rgba(255,207,110,${al.toFixed(2)})`; x.fillText(label, lx0 + 4, b + 3);
    },
    dot(a, b, rgb) {
      const x = this.x;
      x.fillStyle = "rgba(4,7,13,0.6)"; x.beginPath(); x.arc(a, b, 3.4, 0, 7); x.fill();
      x.fillStyle = `rgba(${rgb},0.95)`; x.beginPath(); x.arc(a, b, 1.9, 0, 7); x.fill();
    },
    load(t) {
      this.loading = true;
      fetch(API + "/cities").then((r) => r.ok ? r.json() : Promise.reject(r.status)).then((L) => {
        this.guests = L; this.loadedAt = t; this.loading = false; ctl.ready();
        if (document.documentElement.classList.contains("still") && document.documentElement.dataset.bg === NAME) this.still();
      }).catch(() => { this.loadedAt = t; this.loading = false; });
    },
    added(c) {                                           // a city just came back from the worker
      this.guests = [c, ...(this.guests || []).filter((g) => g.id !== c.id)];
      this.fresh = this.mine = c.id; this.freshAt = this.lastT || 0;
      this.spin = null; this.aim = { lam: c.lon, phi: Math.max(-60, Math.min(60, c.lat)) };
      if (document.documentElement.classList.contains("still")) { this.lam = this.aim.lam; this.phi = this.aim.phi; this.aim = null; this.still(); }
    },
    rowAt(sx, sy) { return (this.rows || []).find((R) => sx >= R.x0 && sx <= R.x1 && sy >= R.y0 && sy <= R.y1) || null; },
    pickList(R) {                                        // a name in a gutter list: turn the globe to it
      this.spin = null; this.aim = { lam: R.lon, phi: Math.max(-60, Math.min(60, R.lat)) };
      const still = document.documentElement.classList.contains("still");
      this.picked = { name: R.name.split(" · ")[0], lat: R.lat, lon: R.lon, rgb: R.rgb, t: still ? null : this.lastT || 0 };
      if (still) { this.lam = this.aim.lam; this.phi = this.aim.phi; this.aim = null; this.still(); }
    },
    frame(t) { this.draw(t, new Date()); },
    still() { this.dirty = true; this.stillNow = true; this.draw(0, new Date()); this.stillNow = false; },
  };
  window.addEventListener("pointerdown", (e) => {
    const r = document.documentElement;
    if (r.dataset.bg !== NAME || e.target.closest("a,button,input,textarea,select,label,.scene-ctl,.panel,header")) return;
    const R = scene.rowAt(RLX(e), RLY(e));
    if (R) { e.preventDefault(); scene.pickList(R); return; }
    if (r.classList.contains("still")) return;
    scene.spin = null;
    scene.drag = { x: RLX(e), y: RLY(e), lam: scene.lam, phi: scene.phi, hist: [[performance.now(), RLX(e), RLY(e)]], t0: performance.now(), far: 0, touch: e.pointerType === "touch" };
  });
  // zoom with the wheel or a pinch, only with the page put away (otherwise they scroll and zoom the page)
  const mine = (e) => { const r = document.documentElement; return r.dataset.bg === NAME && r.classList.contains("exploring") && !(e.target.closest && e.target.closest(SKIP)); };
  window.addEventListener("wheel", (e) => { if (!mine(e)) return; e.preventDefault(); scene.zoomBy(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004)); }, { passive: false });
  const pts = new Map(); let pinch = 0;
  window.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch" && mine(e)) pts.set(e.pointerId, [e.clientX, e.clientY]); });
  window.addEventListener("pointermove", (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size !== 2) { pinch = 0; return; }
    const [A, B] = [...pts.values()], d = Math.hypot(A[0] - B[0], A[1] - B[1]);
    if (pinch) scene.zoomBy(d / pinch);
    pinch = d; scene.drag = null; scene.spin = null;   // two fingers zoom; they don't turn the globe
  }, { passive: true });
  ["pointerup", "pointercancel"].forEach((k) => window.addEventListener(k, (e) => { pts.delete(e.pointerId); pinch = 0; }));

  // hovering a city names it; on a touch screen a tap does
  const SKIP = "a,button,input,textarea,select,label,.scene-ctl,.panel,header";
  function hoverAt(e) {
    const r = document.documentElement;
    if (r.dataset.bg !== NAME) { if (scene.overRow) { scene.overRow = false; r.style.cursor = ""; } return; }
    const over = !e.target.closest || !e.target.closest(SKIP);
    const was = scene.hover; scene.hover = over ? { x: RLX(e), y: RLY(e), touch: e.pointerType === "touch" } : null;
    const link = !!(over && scene.rowAt(RLX(e), RLY(e)));
    if (link !== !!scene.overRow) { scene.overRow = link; r.style.cursor = link ? "pointer" : ""; }
    if (r.classList.contains("still") && (was || scene.hover) && scene.x) scene.still();
  }
  window.addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") hoverAt(e); }, { passive: true });
  window.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") hoverAt(e); });
  document.addEventListener("pointerleave", () => { scene.hover = null; });
  window.addEventListener("pointermove", (e) => {
    const D = scene.drag; if (!D) return;
    scene.lam = D.lam - (RLX(e) - D.x) / scene.r * 60;
    scene.phi = Math.max(-80, Math.min(80, D.phi + (RLY(e) - D.y) / scene.r * 60));
    D.hist.push([performance.now(), RLX(e), RLY(e)]); if (D.hist.length > 8) D.hist.shift();
    D.far = Math.max(D.far, Math.hypot(RLX(e) - D.x, RLY(e) - D.y));
  }, { passive: true });
  ["pointerup", "pointercancel"].forEach((t) => window.addEventListener(t, (e) => {
    const D = scene.drag; if (!D) return;
    scene.drag = null; scene.dirty = true;
    if (t === "pointerup" && D.far < (D.touch ? 10 : 5) && performance.now() - D.t0 < 500) { scene.lam = D.lam; scene.phi = D.phi; scene.tap(D.x, D.y, D.touch); return; }
    // the flick: how fast the pointer was moving over its last ~100 ms, in degrees a second
    const now = performance.now(), H = D.hist.filter((q) => now - q[0] < 120);
    if (H.length > 1 && !document.documentElement.classList.contains("still")) {
      const a = H[0], b = H[H.length - 1], dt = Math.max(16, b[0] - a[0]) / 1000;
      const l = (b[1] - a[1]) / scene.r * 60 / dt, p = (b[2] - a[2]) / scene.r * 60 / dt;
      if (Math.hypot(l, p) > 20) scene.spin = { l: Math.max(-720, Math.min(720, l)), p: Math.max(-200, Math.min(200, p)) };
    }
    if (document.documentElement.classList.contains("still")) scene.still();
  }));

  // ---------- the city box ----------
  // only a place from the gazetteer can be sent, and only its id: there is no free text to moderate
  let names = Intl.DisplayNames ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
  const country = (cc) => { try { return (names && names.of(cc) || cc).toLowerCase(); } catch (e) { return cc.toLowerCase(); } };
  const place = (g) => `${g.name.toLowerCase()}${g.admin ? ", " + g.admin.toLowerCase() : ""}, ${country(g.cc)}`;
  const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/ +/g, " ").trim();
  let GAZ = null, gazP = null;
  const gaz = () => gazP || (gazP = fetch("/data/cities.txt").then((r) => r.text()).then((T) => {
    GAZ = T.split("\n").filter(Boolean).map((l) => { const [id, name, cc, admin] = l.split("\t"); return { id: +id, name, cc, admin, k: fold(name), c: fold(country(cc) + " " + cc + " " + (admin || "")) }; });
  }));
  function search(q) {
    const [a, b] = q.split(",").map(fold); if (!a) return [];
    const hit = [], word = [];
    for (const g of GAZ) {
      if (b && !(" " + g.c).includes(" " + b)) continue;
      if (g.k.startsWith(a)) hit.push(g); else if (word.length < 8 && g.k.includes(" " + a)) word.push(g);
      if (hit.length >= 8) break;
    }
    return hit.concat(word).slice(0, 8);
  }

  const ctl = document.createElement("div");
  ctl.id = "home-ctl"; ctl.className = "scene-ctl"; ctl.hidden = true;
  ctl.innerHTML = '<div class="home-zoom"><button type="button" data-z="0.8" aria-label="zoom out">−</button><button type="button" data-z="1.25" aria-label="zoom in">+</button></div>' +
    '<button type="button" class="home-open" hidden>add your city</button>' +
    '<form hidden><div class="home-row"><label class="vh" for="home-q">your city</label><input id="home-q" type="text" autocomplete="off" spellcheck="false" placeholder="your city" ' +
    'role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="home-opts"><button type="button" class="home-x" aria-label="close">×</button></div>' +
    '<div class="home-row"><label class="vh" for="home-by">display name (optional)</label><input id="home-by" aria-describedby="map-note" type="text" maxlength="24" autocomplete="nickname" placeholder="display name (optional)">' +
    '<button type="submit" class="home-add" aria-describedby="map-note">add</button></div><small class="home-row" id="map-note">your city and any name you enter will be public.</small><ul id="home-opts" role="listbox" hidden></ul></form><span class="home-msg" role="status"></span>';
  const openB = ctl.querySelector(".home-open"), form = ctl.querySelector("form"), inp = ctl.querySelector("#home-q"), byIn = ctl.querySelector("#home-by"),
    ul = ctl.querySelector("ul"), msg = ctl.querySelector(".home-msg");
  let opts = [], hi = 0, busy = false, live = false, chosen = null;
  ctl.ready = () => { if (!live && form.hidden) openB.hidden = false; live = true; show(); };
  ctl.querySelector(".home-zoom").addEventListener("click", (e) => { const b = e.target.closest("[data-z]"); if (b) scene.zoomBy(+b.dataset.z); });
  const say = (s) => { msg.textContent = s; };
  function render() {
    ul.innerHTML = opts.map((g, i) => `<li role="option" id="home-o${i}" aria-selected="${i === hi}" data-i="${i}">${esc(place(g))}</li>`).join("");
    ul.hidden = !opts.length; inp.setAttribute("aria-expanded", String(!!opts.length));
    if (opts.length) inp.setAttribute("aria-activedescendant", "home-o" + hi); else inp.removeAttribute("aria-activedescendant");
  }
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function open(on) {
    form.hidden = !on; openB.hidden = on; say("");
    if (on) { inp.value = ""; chosen = null; opts = []; render(); inp.focus(); gaz().catch(() => say("couldn't load the list of cities.")); }
  }
  function choose(g) { chosen = g; inp.value = place(g); opts = []; render(); say(""); byIn.focus(); }
  async function send(g) {
    if (busy) return; busy = true; say("adding " + g.name.toLowerCase() + "…"); opts = []; render();
    try {
      const r = await fetch(API + "/cities", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: g.id, by: byIn.value.trim() }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { say(d.error || "that didn't work. try later."); return; }
      try { localStorage.setItem("rl-home-mine", String(d.id)); } catch (e) {}
      scene.added(d); form.hidden = true; openB.hidden = false; chosen = null;
      say(d.n > 1 ? `${d.name.toLowerCase()} again: added ${d.n} times now.` : `${d.name.toLowerCase()} is on the map.`);
      if (window.RLAch) RLAch.unlock("home");
    } catch (e) { say("couldn't reach the map. try later."); }
    finally { busy = false; }
  }
  openB.addEventListener("click", () => open(true));
  ctl.querySelector(".home-x").addEventListener("click", () => open(false));
  inp.addEventListener("input", () => { if (!GAZ) { gaz().then(() => inp.dispatchEvent(new Event("input"))); return; } chosen = null; opts = search(inp.value); hi = 0; render(); });
  byIn.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); open(false); openB.focus(); } });
  inp.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (opts.length) { hi = (hi + (e.key === "ArrowDown" ? 1 : opts.length - 1)) % opts.length; render(); } }
    else if (e.key === "Escape") { e.preventDefault(); open(false); openB.focus(); }
  });
  // enter in the city box picks the highlighted city; enter in the name box (or "add") sends it
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (document.activeElement === inp && opts[hi]) choose(opts[hi]);
    else if (chosen) send(chosen);
    else if (opts[hi]) choose(opts[hi]);
    else say(inp.value.trim() ? "pick a city from the list." : "type your city first.");
  });
  ul.addEventListener("pointerdown", (e) => { const li = e.target.closest("li"); if (li) { e.preventDefault(); choose(opts[+li.dataset.i]); } });
  function show() { ctl.hidden = document.documentElement.dataset.bg !== NAME; }
  try { scene.mine = +localStorage.getItem("rl-home-mine") || undefined; } catch (e) {}
  const mount = () => { document.body.appendChild(ctl); show(); new MutationObserver(show).observe(document.documentElement, { attributes: true, attributeFilter: ["data-bg"] }); };
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
  window.RLScenes[NAME] = scene;
})();
