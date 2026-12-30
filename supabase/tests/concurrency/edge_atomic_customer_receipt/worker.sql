set role service_role;
select edge_conc_customer.receive(:worker, 'shared');
select edge_conc_customer.receive(:worker, 'distinct');
