#!/bin/bash

tail -n+2 spend_balance.csv | ./awk.sh > spend_balance.dat
gnuplot -e "titel='Spend Balance';filestem='spend_balance'" graph.gnuplot
rm spend_balance.dat

tail -n+2 adjust_down.csv | ./awk.sh > adjust_down.dat
gnuplot -e "titel='Adjust Down';filestem='adjust_down'" graph.gnuplot
rm adjust_down.dat

tail -n+2 adjust_up.csv | ./awk.sh > adjust_up.dat
gnuplot -e "titel='Adjust Up';filestem='adjust_up'" graph.gnuplot
rm adjust_up.dat

tail -n+2 top_up.csv | awk -F";" '{print $1 ";" $2/$3}' | ./awk.sh > top_up.dat
gnuplot -e "titel='Top Up';filestem='top_up'" graph.gnuplot
rm top_up.dat

