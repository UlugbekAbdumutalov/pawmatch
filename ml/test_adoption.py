"""Targeted leakage and retrieval-contract regression checks using synthetic records."""
import io
import unittest
import numpy as np
from prepare_model import apply_historical_selection
from adoption import Profile, PhotoHash, DuplicateIndex, color_relevance, grouped_partition, candidate_pool, alternative_is_duplicate

class AdoptionProtocolTests(unittest.TestCase):
    def test_manifest_selection_is_bound_to_full_encoder_run(self):
        result={'model_sha256':'model-a','cpu_cap_requested':0,'selection':{'alpha':1},'seed':123}
        manifest={'modelSha256':'model-a','alpha':0}
        self.assertTrue(apply_historical_selection(manifest,result))
        self.assertEqual(manifest['alpha'],1)
        self.assertFalse(apply_historical_selection(manifest,{**result,'cpu_cap_requested':50}))
        self.assertFalse(apply_historical_selection({'modelSha256':'model-b'},result))

    def test_coat_set_jaccard(self):
        query=Profile('q','r1',1,65,None)
        values=[Profile('a','r2',1,65,None),Profile('b','r3',1,1,None),
                Profile('c','r4',1,4,None),Profile('d','r5',1,67,None)]
        np.testing.assert_allclose(color_relevance(query,values),[1,.5,0,2/3],rtol=1e-6)

    def test_group_disjoint(self):
        profiles=[Profile(str(i),'r'+str(i//2),i%2+1,1,None) for i in range(60)]
        a,b=grouped_partition(profiles,.7,1234)
        self.assertEqual(len(a)+len(b),60)
        self.assertFalse({p.rescuer for p in a}&{p.rescuer for p in b})
        query=a[0];eligible=[p for p in b if p.species==query.species]
        ranks=candidate_pool(query,eligible,11,'test','coat')
        self.assertEqual(ranks,candidate_pool(query,eligible,11,'test','coat'))
        self.assertTrue(all(p.rescuer!=query.rescuer and p.species==query.species for p in ranks))

    def test_duplicate_clusters_and_near_rejections(self):
        tiny=np.zeros((8,8,3),np.int16)
        index=DuplicateIndex(4)
        a=PhotoHash(b'a',0,0,tiny)
        b=PhotoHash(b'a',0,0,tiny)
        c=PhotoHash(b'c',1,1,tiny+2)
        d=PhotoHash(b'd',1,(1<<64)-1,tiny+100)
        for i,k in enumerate([a,b,c,d]):index.observe(i,str(i),k)
        profiles=[Profile(str(i),'r'+str(i),1,1,None,first=str(i)) for i in range(4)]
        drop,stats=index.clusters(profiles)
        self.assertEqual(drop,{0,1,2});self.assertEqual(stats['cross_rescuer_clusters'],1)
        self.assertEqual(index.counts['near_cross_profile_rejected_edges'],2)
        self.assertTrue(alternative_is_duplicate(a,c))
        self.assertFalse(alternative_is_duplicate(a,d))

if __name__=='__main__':unittest.main()
