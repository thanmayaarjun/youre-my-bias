// a stand-in portrait for the tests: simple shapes, nobody real
import sharp from "sharp";
export const person = (w, h) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 550 850" preserveAspectRatio="xMidYMid slice" width="${w}" height="${h}">
<defs><linearGradient id="b" x2="1" y2="1"><stop stop-color="#bfe0f2"/><stop offset="1" stop-color="#6f9fc4"/></linearGradient><radialGradient id="f" cx=".4" cy=".35"><stop stop-color="#ffdcc4"/><stop offset="1" stop-color="#d99a78"/></radialGradient></defs>
<rect width="550" height="850" fill="url(#b)"/><path d="M110 760V390c0-270 330-270 330 0v370z" fill="#2c1c1d"/><path d="M40 850c10-190 130-210 235-210s225 20 235 210z" fill="#efe9df"/><path d="M225 540h100v110c-20 40-80 40-100 0z" fill="#d79a7a"/>
<ellipse cx="275" cy="420" rx="125" ry="158" fill="url(#f)"/><path d="M146 420c-10-190 270-190 258 0-20-90-60-120-110-130-60 40-120 40-148 130z" fill="#2c1c1d"/>
<g fill="#2c1c1d"><ellipse cx="222" cy="425" rx="15" ry="18"/><ellipse cx="328" cy="425" rx="15" ry="18"/></g><path d="M235 510q40 34 80 0" stroke="#b8323e" stroke-width="11" fill="none" stroke-linecap="round"/><g fill="#f0868a" opacity=".5"><circle cx="190" cy="475" r="26"/><circle cx="360" cy="475" r="26"/></g></svg>`)).jpeg().toBuffer();
