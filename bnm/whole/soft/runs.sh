# usage: runs.sh id1 "args1" id2 "args2"
C="-r3 1 -px -0.066 -pz 0.038 -air 2 -dt 0.0006 -tau 0.012 -after 8 -ts 0.0013 -hold 0.5 -p2 700"
(timeout 570 ./softn -id $1 $C $2 > n$1.log 2>&1) & (timeout 570 ./softn -id $3 $C $4 > n$3.log 2>&1) & wait
for i in $1 $3; do echo "== $i"; grep "free at\|frames" n$i.log; grep "^t" n$i.log | awk 'NR%'${5:-6}'==0' | sed 's/ ke.*ct/ ct/; s/ phase / /' | cut -c1-150|head -18; done
