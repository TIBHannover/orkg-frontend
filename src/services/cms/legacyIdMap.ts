import { LegacyIdCollection } from '@/services/cms/types';

// Strapi 5 replaced the numeric entry ids of Strapi 4 with documentIds generated during the migration.
const LEGACY_ID_MAP_CSV = `collection,legacy_id,document_id
about-page-categories,1,la8bn55fe4la6yzg4wui4cqz
about-page-categories,2,bmz60erkq1rz62mj8v22n5nc
about-page-categories,3,h6q07um6fke63oj2l5517bfp
about-page-categories,5,edxo3b80j8ibqgm9rcelthio
about-pages,1,g1jbaznrptvip126jhfa4tvx
about-pages,2,uhwb8y1zbu9lnf7u9xorl6k4
about-pages,4,yfpe4mwkxgn3dcx8qsnqar5a
about-pages,5,epbob6cohkuxmo67kz30b6vu
about-pages,6,i4eox1oy7i24a21lvfighf0w
about-pages,7,ayuur13unr9kreepxsxkk4yz
about-pages,8,xtfxn11c2x4selmmkppg01q4
about-pages,9,dj3kxnjkmirw5oiidmbkloqx
about-pages,10,r40vxm4xkpr3t1mqcrb7xoc2
about-pages,11,ueby3m7f1wy3jehv7ly9g5l3
about-pages,14,e7acpvwm34ty3yb4w0pyqcy5
about-pages,15,raquuv3a78c2c9h6a2egdwf3
about-pages,16,qv31g6jh2jdkbty9cgteqxzn
about-pages,17,fsivniol2mwdaylihx7dbuq7
about-pages,18,rg6mq8vhby8ifug9hwdnf32f
about-pages,19,a79ho6l99lajhv3cl092dpb2
about-pages,20,wc5l0u0unk5863d28qr3agfn
about-pages,21,g87n8yp9ysfon6ol2mitjlp4
about-pages,22,flifcycunyzwfdu8475wyv5q
about-pages,23,o0669xsikowx9hp0k20z18rt
about-pages,24,z4u8azgrvqtjqr0njz1b1pbk
about-pages,25,v4jhqmgb7lvtx8e7z2q44ved
about-pages,26,xfsuuurfpzg9i62dlidzz6az
about-pages,27,c1zzeq4tbsriwzawsntzri0a
about-pages,28,w02e7yydqlua8wd2s4hi2zr5
about-pages,30,o2ebpha3y6ii67mgca0tfbj8
about-pages,31,rppgtdlfj8nptbytl1h7irzf
about-pages,32,jis48g4zmbbo50caooryzdo8
about-pages,33,wm4hl17tk1hcssvg15uz9jrd
about-pages,35,xwcbekqqrck7re9zmigatmmi
about-pages,36,ncm6asj28polvsi5gsvguyac
about-pages,37,xj1ak8dckgi6ycmacvo1i5k3
about-pages,38,vt0kumk1xmzq3dout8fvtmb4
about-pages,39,hc87d1bvosmo2apz55ch93g9
about-pages,40,qqnovmgefg60sh2afj7nxzwv
about-pages,41,kqq5bf5yoyuz1rrl3lufwoxl
about-pages,42,zjz63aw2fxm2esnfuul55yfq
help-articles,1,zkxxdvku2l67ijzc29kxib1m
help-articles,2,qg96mcc48e8eywqyn48bmmhm
help-articles,3,l145tc42ul24fs8s0w0zxgpv
help-articles,4,wh8ew1vdbpev99plng60ot7o
help-articles,6,euueu9jq1u82pedrerqf00bs
help-articles,7,ol6475t89aawllcj62trd4t1
help-articles,8,pwiubnoc88bc7i1riuh8mdrq
help-articles,9,un66k61xqr29gkr7i5hsyw2v
help-articles,11,nrv7k2nlxxarcsjbq68ip9lq
help-articles,12,d75qc43hx9eg80me714sigw8
help-articles,14,rrydhazrs7x65isrrgemg2f9
help-articles,15,zrr5t7stqodenbkcf0w9a5nk
help-articles,16,qggo6tfqlkmx76qkbp1fik1y
help-articles,17,ehfig1uq6ho7qexy7uhd406c
help-articles,18,ebtctr20bwr0xat5rygep0y2
help-articles,19,xcgelsy5vrpfjjwvbv51ih5u
help-articles,20,w71ls57hqezfuv1pqmdfi3pr
help-articles,21,tzre3y9maxxb3tqa9w2jcacm
help-articles,23,gnzu605vzzsd26xhc2piuk1b
help-articles,24,z2thsnt2q1yg8ichbn3sxqj0
help-articles,25,ihcxbbosiw8kp8z2ee6cycet
help-articles,26,d004idrbwwkcz94nd91jsb8y
help-articles,27,eulf9qqhxc0kvletw7cm26ic
help-articles,28,l2yt2oclze7tf5eknixthu2x
help-articles,29,nbwipqyqhe4o9xvsh9zl8p9s
help-articles,30,f4vfxrrv7emej4eh85sjz4ms
help-articles,31,cwii659ghuxb4d1t5ewu113k
help-articles,32,vbbecly93aoo3kkun3exodue
help-articles,33,rhl29e1dnyf1d1na0qpiu69r
help-articles,34,o0dc8jhxv9c5vd1s9hfjs3s5
help-articles,37,hbzfj451kbb6khrdnyykx7hy
help-articles,38,glv08ar22hj5plfijycv1fd0
help-articles,39,sehwuop742r5kh8sp3dw6sb1
help-articles,40,uh8bcjsped1xbcj1axpu27q8
help-articles,42,fjv37shobezjcd2zyzjl9uhl
help-articles,44,y4j101budgckh7d28tt7wz88
help-articles,45,fpa4pue1lbvwy4ob5gx35bs3
help-articles,46,ue9121a2580xq9if5ixrfovl
help-articles,47,uj2nac0m5y713d36khjwz9ey
help-articles,49,vae75v7fyf48xnmz6mri43u9
help-articles,50,pat99cs5kf4k5yq7r42v3c4w
help-articles,51,ym4v9ettnkxr5wminiyedzk6
help-articles,52,fnn71i7iqu71srswrpoxjaka
help-articles,53,s6t34qjucyhubz4xciqys7m3
help-articles,54,p6zrdg1ux3vi185uw5zv7rov
help-articles,57,gslwsfgylabypkvnpf3tmnir
help-articles,58,pknnp6hla72ngjsyqqwkspq0
help-articles,59,w03164hogyjch5sztxuxqw60
help-articles,60,ltpwruq0alfic6vcyij2q4qg
help-articles,61,xfx4ghmgfe9556n0m4pcpime
help-articles,62,pjpqweaz5aczk085fjb59qmq
help-articles,63,j1rocsxhtjxytdjxua866mb7
help-articles,64,maw7pdyn9rh9dyjinjxb2eht
help-articles,65,b1zg7rhp3xwkydg96oc1it3q
help-categories,1,djpx0bj4z8tmeij1gdawtn62
help-categories,2,q8kb2gwjgtyluxkl4outscvq
help-categories,3,fhiy43k4ao4zx9j59bawxoli
help-categories,4,fiz3zv66lyipyv61m58tgckn
help-categories,5,fy2nzhvc6l22qle1s12bbl2i
`;

const toKey = (collection: string, legacyId: string) => `${collection}/${legacyId}`;

const parseLegacyIdMap = (csv: string) => {
    const documentIdByLegacyId = new Map<string, string>();
    for (const line of csv.split('\n').slice(1)) {
        const [collection, legacyId, documentId] = line.split(',').map((cell) => cell.trim());
        if (collection && legacyId && documentId) {
            documentIdByLegacyId.set(toKey(collection, legacyId), documentId);
        }
    }
    return documentIdByLegacyId;
};

const documentIdByLegacyId = parseLegacyIdMap(LEGACY_ID_MAP_CSV);

export const getMappedDocumentId = (collection: LegacyIdCollection, legacyId: string) => documentIdByLegacyId.get(toKey(collection, legacyId));
