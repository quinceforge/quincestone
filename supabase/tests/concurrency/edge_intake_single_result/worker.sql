set role service_role;
select edge_conc_single.receive(:worker);
select edge_conc_single.claim(:worker);
select edge_conc_single.complete(:worker);
