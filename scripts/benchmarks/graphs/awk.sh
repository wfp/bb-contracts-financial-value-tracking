#!/bin/bash

awk -F";" \
    'OFS=";" {
        if (!min_t) min_t=$1;

        t=($1-min_t)/3600/24;
        gas=$2/1000;

        if ((t-x)<1 && count>0) {
            sum+=gas;
            sum_square+=gas**2;
            count+=1;
            if (gas>max) max=gas;
            if (gas<min) {
                min=gas;
            }
        } else {
            if (count>0) {
                avg = sum/count;
                stdev = sqrt((1/count)*((sum_square) - (((sum)^2)/count)))
                low = (avg-stdev)<min ? min : avg-stdev;
                high = (avg+stdev)>max ? max : avg+stdev;
                print x+1, low, min, max, high, avg;
            };
            x=t; sum=gas;
            sum_square=gas**2;
            min=gas; max=gas;
            count=1;
            sum_square=gas**2;
        }
    } END {
        avg = sum/count;
        stdev = sqrt((1/count)*((sum_square) - (((sum)^2)/count)))
        low = (avg-stdev)<min ? min : avg-stdev;
        high = (avg+stdev)>max ? max : avg+stdev;
        print x+1, low, min, max, high, avg;
    }'

