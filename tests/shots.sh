#!/bin/sh
# joins the loop's screenshots into three sheets
cp tests/out/save-front.png tests/out/sf.png; cp tests/out/save-back.png tests/out/sb.png
node tests/sheet.mjs tests/out/s1.png 1-who 2-name 3-photo 4-crop 5-foil 7-decorate 6-back & node tests/sheet.mjs tests/out/s2.png 9-sent f1-sealed f3-facedown f5-front f6-note f7-save &
node tests/sheet.mjs tests/out/s3.png sf sb f8-reply f9-reply-crop f10-reply-deco x-320 x-flat & wait
