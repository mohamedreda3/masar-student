/**
 * One time zone for the whole platform: UAE (Asia/Dubai, GMT+4).
 * Every date is shown in UAE time whatever the device zone is (a device in GMT+3 showed 18:30 for 19:30).
 * Date#toLocaleString / toLocaleDateString / toLocaleTimeString use Asia/Dubai unless a call passes its own timeZone.
 * Imported first in main.jsx.
 */
export const APP_TIME_ZONE = "Asia/Dubai";
export const APP_UTC_OFFSET = "+04:00";

const withZone = (options) => (options && options.timeZone ? options : { ...(options || {}), timeZone: APP_TIME_ZONE });

if (!Date.prototype.__uaeTimeZone) {
  ["toLocaleString", "toLocaleDateString", "toLocaleTimeString"].forEach((name) => {
    const original = Date.prototype[name];
    Object.defineProperty(Date.prototype, name, {
      configurable: true,
      writable: true,
      value: function (locales, options) {
        return original.call(this, locales, withZone(options));
      },
    });
  });
  Object.defineProperty(Date.prototype, "__uaeTimeZone", { value: true });
}
