$(document).ready(function(){
  appendToHistory("Intro",false);
  $('.input').focus();
});

$(document).keypress(function(e) {
  if (e.charCode == 13) {
    e.preventDefault();
    processInput()
  }
});

$('#theGame').on('click', function () {
  $('.input').focus();
});

function processInput() {
  //var newText = $("<div>").text($(".input").text()).html();
  var newText = $(".input").text();
  if (newText !== "") {
    $(".input").text("");
    appendToHistory("> " + newText);
    var parts = newText.split(" ");
    doAction(parts);
    // $(".history").append($("<p>").text(newText));
  }
}

function doAction(parts) {
  appendToHistory("I don't know what that means");
}

function appendToHistory(text,linebreak) {
  if (linebreak === undefined || linebreak === true) {
    $(".history").append($("<br>")).append(document.createTextNode(text));
  } else {
    $(".history").append(document.createTextNode(text));
  }
  $('#theGame').scrollTop($('#theGame')[0].scrollHeight);
}
