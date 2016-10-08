# 404 Adventure

A small text adventure for a "page not found" page.

## Styles

The engine gives names to the elements that it makes, so that a page can style
them:

| Selector | Element |
| --- | --- |
| `#history` | everything that was printed so far |
| `#input` | the line where the player types |
| `.gameSpan` | both of the above |
| `.historytext` | every piece of printed text |
| `.historytext.longWord` | what the player typed |
| `.historytext.highlight1` | the score, and the error when a save does not load |
| `.historytext.highlight2` | achievements and points |

A story can add its own names. The `style` of a `text` action becomes one more
class next to `historytext`.
