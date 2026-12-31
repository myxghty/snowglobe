# Snow Globe
A snow globe in your browser. This website is a fun addition to this christmas. Take the snowglobe and drag it with your mouse to see the snow inside the snow globe fly around welcoming the winter.

## How it works
- The snow globe is plain HTML and JavaScript, drawn on a canvas.
- About 60 times a second, `update()` moves every flake and `draw()` redraws the scene.
- Every snowflake gets its own position, velocity and size, making it feel as natural as possible.
- Snowflake positions are stored relative to the globe (centre = 0, glass = 1), then converted to pixels when drawing. This keeps the physics simple and works with any window size.
- Each frame, gravity adds downward speed and drag removes 4% of it, so the snowflakes reach a slow, steady falling speed.
- If a snowflake goes past the glass, it's bounced back. Gravity then slides it down to the bottom.

## How to install
Clone the git repo and write the given code to open the page

```bash
git clone https://github.com/myxghty/snowglobe
cd snowglobe
python3 -m http.server 8000
```
Then open http://localhost:8000 in your browser.

(You can also just double-click `index.html`.)

## Chanllenges I faced
I found making of the globe's grphics and the room difficult as all I had were shapes and it proved to be difficult
and making the physics part to work, moving the snowflakes wasn't that hard but making it slide off of the tree and making them pile up in the  bottom proved to be very difficult

## AI Disclosure
I used AI to help me create the graphics and assist me with the physics

Made by [shesanth](https://github.com/myxghty)

## Shipped by shipper
A CLI tool I made to ship things faster