set datafile separator ';'

# set xdata time
# set timefmt "%s"
# set format x "%Y-%m-%d"

set title titel
set ylabel "Gas Usage (in Kgas)" 
set xlabel "Time (in days)"
set yrange [0:]


set terminal pngcairo size 1440,1080 enhanced font 'Segoe UI,10' 
set output filestem.".png"

# first=0;
# offset=0;
# func(x)=(offset=(first==0)?x:offset,first=1,x-offset)
# 
# set style line 1 lc rgb 'black' pt 1
# plot '< cat -' using (func($1)/3600/24):($2/1000) with points ls 1 notitle

# plot '< cat -' using 1:2:3:4 with errorbars notitle

set style fill solid
set boxwidth 0.2

plot filestem.'.dat' using 1:2:3:4:5 with candlesticks lt 3 lw 2 notitle whiskerbars, \
    '' using 1:6 with lines

