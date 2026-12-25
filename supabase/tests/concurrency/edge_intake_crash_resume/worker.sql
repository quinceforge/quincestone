set role service_role;
select edge_conc_resume.receive(:worker);
select edge_conc_resume.claim(:worker);
select edge_conc_resume.complete(:worker);
