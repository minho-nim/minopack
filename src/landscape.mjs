// Contours traced on the two approved views. Each boundary belongs to both
// neighbours. A small overlap covers antialiasing while the camera moves.
const wide = {
  size:[1672,941],
  ridge:[[0,460],[84,445],[154,464],[333,446],[435,468],[532,458],[595,466],[715,451],[868,473],[1040,439],[1065,439],[1066,395],[1072,389],[1074,348],[1080,348],[1082,390],[1089,394],[1091,441],[1111,442],[1112,407],[1119,407],[1122,444],[1320,469],[1456,453],[1582,475],[1672,464]],
  city:[[0,495],[109,492],[110,485],[136,485],[140,500],[257,499],[304,485],[304,467],[335,467],[336,486],[345,486],[345,458],[377,458],[378,487],[417,488],[419,500],[701,479],[775,489],[880,500],[932,496],[933,483],[957,483],[959,495],[1179,493],[1290,500],[1490,496],[1672,497]],
  water:[[0,538],[333,536],[535,522],[576,537],[1672,537]],
  near:[[0,701],[105,687],[353,692],[379,658],[422,634],[477,637],[534,690],[649,696],[652,661],[673,661],[676,697],[1305,697],[1307,671],[1330,671],[1330,695],[1395,692],[1415,650],[1474,636],[1530,650],[1560,690],[1672,688]]
};
const tall = {
  size:[941,1672],
  ridge:[[0,775],[82,764],[134,782],[214,768],[282,782],[362,771],[444,783],[517,775],[559,785],[674,759],[687,758],[687,721],[694,711],[695,683],[700,683],[702,710],[708,718],[709,760],[721,762],[722,735],[729,735],[731,765],[844,785],[904,772],[941,782]],
  city:[[0,805],[82,795],[137,803],[184,801],[198,800],[198,783],[218,783],[218,800],[225,800],[225,777],[248,777],[250,800],[360,805],[452,806],[555,804],[614,797],[717,809],[837,799],[941,800]],
  water:[[0,838],[234,836],[358,826],[384,838],[941,838]],
  near:[[0,1034],[85,1034],[110,994],[174,970],[275,988],[321,1037],[352,1037],[355,1004],[380,1004],[380,1036],[714,1037],[719,1009],[750,1009],[754,1036],[769,1036],[787,990],[846,977],[894,994],[912,1036],[941,1036]]
};

export const planes = ['sky','ridge','city','water','near'];
function contours({size:[width,height],ridge,city,water,near}) {
  const rows = [[[0,0],[width,0]],ridge,city,water,near,[[0,height],[width,height]]];
  return Object.fromEntries(planes.map((name,i)=>{
    const edge = rows[i+1].map(([x,y])=>[x,Math.min(height,y+3)]).reverse();
    const points = [...rows[i],...edge].map(([x,y])=>
      (100*x/width).toFixed(3)+'% '+(100*y/height).toFixed(3)+'%');
    return [name,'polygon('+points.join(',')+')'];
  }));
}
export const landscape = contours(wide);
export const portrait = contours(tall);

// Convert traced polylines into the first covered pixel of each column.
export function scanlines(phone, width, height) {
  const art = phone ? tall : wide;
  return planes.slice(1).map(name => {
    const points = art[name];
    const row = new Uint16Array(width);
    let j = 1;
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) * art.size[0] / width;
      while (points[j][0] <= u) j++;
      const [x0, y0] = points[j-1], [x1, y1] = points[j];
      row[x] = Math.round((y0 + (y1-y0)*(u-x0)/(x1-x0))*height/art.size[1]);
    }
    return row;
  });
}
