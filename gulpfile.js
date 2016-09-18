var gulp = require('gulp')
    sass = require('gulp-sass'),
    rename = require("gulp-rename"),
    uglify = require('gulp-uglify'),
    concat = require('gulp-concat');

gulp.task('minifyLib', function() {
  return gulp.src(['./source/textgame.js'])
    .pipe(uglify({mangle: true}))
    .pipe(rename(function (path) {path.extname = ".min.js"}))
    .pipe(gulp.dest('./lib/'))
});


gulp.task('compileDefaultStyles', function() {
    return gulp.src('./source/sass/*.scss')
        .pipe(sass({
            'outputStyle' : 'compressed'
        }))
        .pipe(gulp.dest('./lib/css/'));
});

gulp.task('compileExampleStyles', function() {
    return gulp.src('./example/*.scss')
        .pipe(sass({
            'outputStyle' : 'compressed'
        }))
        .pipe(gulp.dest('./example/'));
});

gulp.task('default', ['build']);
gulp.task('build', ['minifyLib','compileDefaultStyles']);
gulp.task('example', ['compileExampleStyles']);
gulp.task('buildall', ['minifyLib','compileDefaultStyles','compileExampleStyles']);

