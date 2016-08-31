$(document).keypress(function(e) {
  if (e.charCode == 13) {
    e.preventDefault();
    processInput()
  }
});

function processInput() {
  //var newText = $("<div>").text($(".input").text()).html();
  var newText = $(".input").text();
  if (newText !== "") {
    $(".input").text("");
    $(".history").append($("<br>")).append(document.createTextNode("> " + newText));
    // $(".history").append($("<p>").text(newText));
  }
}
