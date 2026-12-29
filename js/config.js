// Every number you may want to tune lives here.
export const PLACE = { name: 'American College of the Middle East, Kuwait', lat: 29.167495, lon: 48.099609, utcOffset: 3 };
export const EARTH_R = 6371, MOON_R = 1737.4, ATMO_H = 100, AU = 149597870.7, LIGHT = 299792.458; // km, km/s

export const LOOK = { fov: 60, damping: 7, maxPitch: 88 };
export const SPEEDS = [0.25, 0.5, 1, 2, 4, 8];
export const SPEED_EASE = 1.6;               // higher = speed changes settle faster

export const FLIGHT = {                      // positions in metres east / north of ACM
  viewer: [24, -462], rocket: [-32, -245],
  heading: 12,                               // degrees east of north that you face at the start (wide screens)
  liftOff: 3.2, climb: 5,                    // seconds before lift-off; seconds for the climb to grow e-fold
  glide: [30, 44.2],                         // seconds: you drift up to the rocket and over its nose
  fade: [78, 95],                            // altitudes (km): it dissolves only once it is below you
  earthViewRadius: 17500,                    // km from Earth's centre
  moonViewRadius: 5600,                      // km from the Moon's centre
  moonSunAngle: .3,                          // radians away from the Sun's direction: small = full Moon, larger = more shadow
};
export const LIGHTING = { sun: 5, stars: 1.0, milkyWay: 0.26, exposure: { ground: 1.95, space: 1.15 }, bloom: 0.14 };
export const QUALITY = { maxPixelRatio: 1.6, tabletPixelRatio: 1.3, minPixelRatio: 0.7, slowFrameMs: 27 };
export const COMFORT = { turn: 62 };           // the guided view never turns faster than this (degrees per second), whatever the speed
export const VOLUME = 0.6;
